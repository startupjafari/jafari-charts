/**
 * A minimal PDF 1.4 writer: pages with content streams, the two standard Helvetica
 * fonts, transparency through ExtGState, and RGB(A) images. No dependencies; streams are
 * compressed with the platform's `CompressionStream` where it exists.
 */

/** Raw image pixels (RGBA, 8 bits per channel, unpremultiplied, rows top to bottom). */
export interface PdfImage {
  width: number;
  height: number;
  rgba: Uint8Array | Uint8ClampedArray;
}

/** Document information (shown by viewers in the document properties). */
export interface PdfInfo {
  title?: string;
  author?: string;
  subject?: string;
  creationDate?: Date;
}

/** Formats a number for a content stream: at most 3 decimals, no exponent, no "-0". */
export function num(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const r = Math.round(v * 1000) / 1000;
  if (r === 0) return '0';
  const s = r.toFixed(3).replace(/\.?0+$/, '');
  return s;
}

/** A PDF literal string of byte values: `(…)` with escapes, ASCII only (octal above 126). */
export function pdfString(bytes: readonly number[]): string {
  let s = '(';
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) s += `\\${String.fromCharCode(b)}`;
    else if (b < 0x20 || b > 0x7e) s += `\\${b.toString(8).padStart(3, '0')}`;
    else s += String.fromCharCode(b);
  }
  return `${s})`;
}

/** A text string for the document information dictionary (UTF-16BE with a BOM, hex). */
function infoString(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex.toUpperCase()}>`;
}

function pdfDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `(D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z)`;
}

const encoder = new TextEncoder();

/** zlib-compresses bytes with `CompressionStream`, or returns null where it is unavailable. */
export async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate');
    const input = cs.writable.getWriter();
    void input.write(data as Uint8Array<ArrayBuffer>);
    void input.close();
    const reader = cs.readable.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      size += value.length;
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  } catch {
    return null;
  }
}

interface Page {
  width: number;
  height: number;
  content: string;
}

/** Builds a PDF document page by page; `toBytes()` serialises it. */
export class PdfWriter {
  private readonly pages: Page[] = [];
  private readonly images: PdfImage[] = [];
  private readonly states = new Map<string, string>();
  private readonly fonts = new Set<'F1' | 'F2'>();
  /** Compress streams (default true; tests switch it off to read the content). */
  compress = true;

  /** Name of the font resource: `F1` Helvetica, `F2` Helvetica-Bold. */
  font(bold: boolean): 'F1' | 'F2' {
    const name = bold ? 'F2' : 'F1';
    this.fonts.add(name);
    return name;
  }

  /** Name of a graphics state with the given fill and stroke opacity. */
  alpha(fill: number, stroke: number): string {
    const key = `${num(fill)} ${num(stroke)}`;
    let name = this.states.get(key);
    if (!name) {
      name = `GS${this.states.size}`;
      this.states.set(key, name);
    }
    return name;
  }

  /** Registers an image and returns its XObject name. */
  image(img: PdfImage): string {
    this.images.push(img);
    return `Im${this.images.length - 1}`;
  }

  /** Adds a page (size in points) with its content stream. */
  addPage(width: number, height: number, content: string): void {
    this.pages.push({ width, height, content });
  }

  /** Serialises the document. */
  async toBytes(info: PdfInfo = {}): Promise<Uint8Array> {
    const chunks: Uint8Array[] = [];
    const offsets: number[] = [];
    let length = 0;
    const push = (b: Uint8Array) => {
      chunks.push(b);
      length += b.length;
    };
    const text = (s: string) => push(encoder.encode(s));
    // Object numbers are fixed up front: 1 catalog, 2 pages, 3 resources, 4 info, then the rest.
    let next = 5;
    const fontIds = new Map<string, number>();
    for (const f of [...this.fonts].sort()) fontIds.set(f, next++);
    const stateIds = new Map<string, number>();
    for (const name of this.states.values()) stateIds.set(name, next++);
    const imageIds = this.images.map(() => {
      const id = next;
      next += 2; // image + its soft mask (unused when opaque)
      return id;
    });
    const pageIds = this.pages.map(() => {
      const id = next;
      next += 2; // page + its content stream
      return id;
    });

    const object = (id: number, body: string) => {
      offsets[id] = length;
      text(`${id} 0 obj\n${body}\nendobj\n`);
    };
    const stream = async (id: number, dict: string, data: Uint8Array) => {
      const packed = this.compress ? await deflate(data) : null;
      const bytes = packed ?? data;
      offsets[id] = length;
      text(
        `${id} 0 obj\n<< ${dict}${packed ? ' /Filter /FlateDecode' : ''} /Length ${bytes.length} >>\nstream\n`,
      );
      push(bytes);
      text('\nendstream\nendobj\n');
    };

    push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a])); // %PDF-1.4
    push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // binary marker comment
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(
      2,
      `<< /Type /Pages /Count ${this.pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`,
    );
    const fontRes = [...fontIds].map(([name, id]) => `/${name} ${id} 0 R`).join(' ');
    const stateRes = [...stateIds].map(([name, id]) => `/${name} ${id} 0 R`).join(' ');
    const imageRes = imageIds.map((id, i) => `/Im${i} ${id} 0 R`).join(' ');
    object(
      3,
      `<< /ProcSet [/PDF /Text /ImageB /ImageC] /Font << ${fontRes} >> /ExtGState << ${stateRes} >> /XObject << ${imageRes} >> >>`,
    );
    const infoEntries = [
      `/Producer ${infoString('Jafari Charts')}`,
      `/CreationDate ${pdfDate(info.creationDate ?? new Date())}`,
      ...(info.title ? [`/Title ${infoString(info.title)}`] : []),
      ...(info.author ? [`/Author ${infoString(info.author)}`] : []),
      ...(info.subject ? [`/Subject ${infoString(info.subject)}`] : []),
    ];
    object(4, `<< ${infoEntries.join(' ')} >>`);
    for (const [name, id] of fontIds)
      object(
        id,
        `<< /Type /Font /Subtype /Type1 /BaseFont /${name === 'F2' ? 'Helvetica-Bold' : 'Helvetica'} /Encoding /WinAnsiEncoding >>`,
      );
    for (const [key, name] of this.states) {
      const [ca, CA] = key.split(' ');
      object(stateIds.get(name) as number, `<< /Type /ExtGState /ca ${ca} /CA ${CA} >>`);
    }
    for (let i = 0; i < this.images.length; i++) {
      const img = this.images[i] as PdfImage;
      const id = imageIds[i] as number;
      const n = img.width * img.height;
      const rgb = new Uint8Array(n * 3);
      const alpha = new Uint8Array(n);
      let opaque = true;
      for (let p = 0; p < n; p++) {
        rgb[p * 3] = img.rgba[p * 4] ?? 0;
        rgb[p * 3 + 1] = img.rgba[p * 4 + 1] ?? 0;
        rgb[p * 3 + 2] = img.rgba[p * 4 + 2] ?? 0;
        const a = img.rgba[p * 4 + 3] ?? 255;
        alpha[p] = a;
        if (a !== 255) opaque = false;
      }
      const common = `/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /BitsPerComponent 8`;
      await stream(
        id,
        `${common} /ColorSpace /DeviceRGB${opaque ? '' : ` /SMask ${id + 1} 0 R`}`,
        rgb,
      );
      if (!opaque) await stream(id + 1, `${common} /ColorSpace /DeviceGray`, alpha);
      else object(id + 1, 'null');
    }
    for (let i = 0; i < this.pages.length; i++) {
      const page = this.pages[i] as Page;
      const id = pageIds[i] as number;
      object(
        id,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] /Resources 3 0 R /Contents ${id + 1} 0 R >>`,
      );
      await stream(id + 1, '', encoder.encode(page.content));
    }

    const xref = length;
    let table = `xref\n0 ${next}\n0000000000 65535 f \n`;
    for (let id = 1; id < next; id++)
      table += `${String(offsets[id] ?? 0).padStart(10, '0')} 00000 n \n`;
    text(table);
    text(`trailer\n<< /Size ${next} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const out = new Uint8Array(length);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  }
}
