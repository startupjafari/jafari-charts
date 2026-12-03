import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { parseColor } from './pdf/color';
import { encodeWinAnsi, isWinAnsi, textWidth } from './pdf/fonts';
import { parsePath, parseTransform } from './pdf/geometry';
import { svgToPdf } from './pdf/svg-to-pdf';
import { num, pdfString, PdfWriter } from './pdf/writer';
import { pdfLayout, svgToPdfBytes } from './pdf';

const latin1 = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('');

/** Checks the cross-reference table: every offset points at its object. */
function checkXref(pdf: string) {
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(pdf)?.[1]);
  expect(pdf.slice(start, start + 4)).toBe('xref');
  const head = /xref\n0 (\d+)\n/.exec(pdf.slice(start));
  const count = Number(head?.[1]);
  const rows = pdf
    .slice(start + (head?.[0].length ?? 0))
    .split('\n')
    .slice(0, count);
  rows.slice(1).forEach((row, i) => {
    const offset = Number(row.slice(0, 10));
    expect(pdf.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true);
    expect(row.length).toBe(19); // 20 bytes with the newline
  });
  expect(pdf).toContain(`/Size ${count}`);
}

/** The decoded content streams of a PDF. */
function contents(bytes: Uint8Array): string[] {
  const pdf = latin1(bytes);
  const out: string[] = [];
  const re = /<<([^<>]*)\/Length (\d+) >>\nstream\n/g;
  for (let m = re.exec(pdf); m; m = re.exec(pdf)) {
    const dict = m[1] ?? '';
    if (dict.includes('/Image')) continue;
    const from = m.index + m[0].length;
    const raw = bytes.slice(from, from + Number(m[2]));
    out.push(dict.includes('/FlateDecode') ? inflateSync(raw).toString('latin1') : latin1(raw));
  }
  return out;
}

const parse = (svg: string) =>
  new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;

describe('pdf geometry', () => {
  it('parses absolute and relative commands, H/V and close', () => {
    expect(parsePath('M10 20 h5 v5 L0 0 l1-1z')).toEqual([
      ['M', 10, 20],
      ['L', 15, 20],
      ['L', 15, 25],
      ['L', 0, 0],
      ['L', 1, -1],
      ['Z'],
    ]);
    // Implicit line-tos after a move, compact numbers.
    expect(parsePath('m1 1 2 2.5.5')).toEqual([
      ['M', 1, 1],
      ['L', 3, 3.5],
    ]);
  });

  it('converts quadratic, smooth and arc segments to cubics', () => {
    const q = parsePath('M0 0Q10 10 20 0');
    expect(q[1]?.[0]).toBe('C');
    expect(q[1]?.slice(5)).toEqual([20, 0]);
    const s = parsePath('M0 0C0 10 10 10 10 0S20-10 20 0');
    // The reflected control point of the smooth curve.
    expect(s[2]?.slice(1, 3)).toEqual([10, -10]);
    // A half circle of radius 10 (compact flags "01"), ending exactly at the target.
    const arc = parsePath('M0 0a10 10 0 0120 0');
    expect(arc.length).toBe(3);
    expect(arc.at(-1)?.slice(5)).toEqual([20, 0]);
    const mid = arc[1]?.slice(5) as number[];
    expect(mid[0]).toBeCloseTo(10, 6);
    expect(Math.abs(mid[1] as number)).toBeCloseTo(10, 6);
  });

  it('composes transforms', () => {
    expect(parseTransform('translate(10,20) scale(2)')).toEqual([2, 0, 0, 2, 10, 20]);
    const r = parseTransform('rotate(90 10 10)');
    expect(r.map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0, 1, -1, 0, 20, 0]);
  });
});

describe('pdf text and colours', () => {
  it('parses computed colours', () => {
    expect(parseColor('rgb(255, 0, 51)')).toEqual({ r: 1, g: 0, b: 0.2, a: 1 });
    expect(parseColor('rgba(0, 0, 0, 0.5)')?.a).toBe(0.5);
    expect(parseColor('#fff')).toEqual({ r: 1, g: 1, b: 1, a: 1 });
    expect(parseColor('color(srgb 0.5 0.25 1 / 0.5)')).toEqual({ r: 0.5, g: 0.25, b: 1, a: 0.5 });
    expect(parseColor('none')).toBeNull();
    expect(parseColor('oklch(0.5 0.1 200)')).toBeNull();
  });

  it('encodes WinAnsi text and measures Helvetica', () => {
    expect(isWinAnsi('Revenue – €1 200')).toBe(true);
    expect(isWinAnsi('Студенты')).toBe(false);
    // Minus sign and narrow no-break space have WinAnsi stand-ins.
    expect(encodeWinAnsi('\u22121\u202f000')).toEqual([0x2d, 0x31, 0xa0, 0x30, 0x30, 0x30]);
    expect(encodeWinAnsi('Ж')).toEqual([0x3f]);
    expect(textWidth(encodeWinAnsi('10'), false)).toBeCloseTo(1.112);
    expect(textWidth(encodeWinAnsi('W'), true)).toBeCloseTo(0.944);
    expect(pdfString([0x28, 0x41, 0x5c, 0xe9])).toBe('(\\(A\\\\\\351)');
    expect(num(1 / 3)).toBe('0.333');
    expect(num(-0.0001)).toBe('0');
    expect(num(12)).toBe('12');
  });
});

describe('svgToPdf', () => {
  it('draws shapes with fill, stroke, opacity, dashes and rounded corners', () => {
    const writer = new PdfWriter();
    const ops = svgToPdf(
      parse(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50">
        <rect width="100%" height="100%" fill="#ffffff"/>
        <g transform="translate(5,5)" style="opacity:0.5">
          <rect x="0" y="0" width="20" height="10" rx="3" style="fill:rgb(255, 0, 0);stroke:none"/>
          <path d="M0 40L90 40" style="fill:none;stroke:rgb(0, 0, 255);stroke-width:2px;stroke-dasharray:4px, 2px;stroke-linecap:round"/>
          <circle cx="50" cy="20" r="4" style="fill:rgba(0, 128, 0, 0.5)"/>
          <rect width="10" height="10" style="visibility:hidden;fill:black"/>
        </g>
      </svg>`),
      { writer },
    );
    expect(ops).toContain('1 0 0 1 5 5 cm');
    expect(ops).toContain('1 0 0 rg');
    expect(ops).toContain('20 3 c'); // rounded corner curve
    expect(ops).toContain('100 0 l\n100 50 l'); // 100% of the root size
    expect(ops).toContain('0 0 1 RG\n2 w\n1 J\n0 j\n[4 2] 0 d');
    expect(ops).toContain('90 40 l\nS');
    expect(ops).toContain('/GS0 gs'); // group opacity
    expect(ops).toContain('/GS1 gs'); // 0.5 × 0.5 on the circle
    expect(ops.match(/ f\n|\nf\n|\nf$/g)?.length).toBe(3); // background, bar, circle; hidden skipped
  });

  it('writes text with anchors, baselines, tspans and halo paint order', () => {
    const writer = new PdfWriter();
    const ops = svgToPdf(
      parse(`<svg xmlns="http://www.w3.org/2000/svg">
        <text x="100" y="20" style="font-size:10px;text-anchor:end;fill:rgb(0, 0, 0)">10</text>
        <text x="50" y="30" style="font-size:10px;text-anchor:middle;dominant-baseline:central;font-weight:700;fill:rgb(0, 0, 0);stroke:rgb(255, 255, 255);stroke-width:3px;paint-order:stroke">AB</text>
        <text x="0" y="50" style="font-size:10px;fill:rgb(0, 0, 0)"><tspan x="0" dy="0">One</tspan><tspan x="0" dy="12">Two</tspan></text>
      </svg>`),
      { writer },
    );
    // "10" is 11.12 px wide at 10 px: anchored at its end.
    expect(ops).toContain('1 0 0 -1 88.88 20 Tm\n(10) Tj');
    // Central baseline shifts down by 0.35 em; bold font; stroke first, then fill.
    expect(ops).toMatch(
      /\/F2 10 Tf\n1 Tr\n1 0 0 -1 [\d.]+ 33.5 Tm\n\(AB\) Tj[^]*0 Tr\n1 0 0 -1 [\d.]+ 33.5 Tm/,
    );
    expect(ops).toContain('1 0 0 -1 0 50 Tm\n(One) Tj');
    expect(ops).toContain('1 0 0 -1 0 62 Tm\n(Two) Tj');
  });

  it('rasterises text the standard fonts cannot show, or prints "?" without a rasteriser', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><text x="10" y="20" style="font-size:12px;fill:rgb(0, 0, 0);text-anchor:middle">Студенты</text></svg>`;
    const plain = svgToPdf(parse(svg), { writer: new PdfWriter() });
    expect(plain).toContain('(????????) Tj');
    const writer = new PdfWriter();
    const calls: string[] = [];
    const ops = svgToPdf(parse(svg), {
      writer,
      rasterText: (text, font) => {
        calls.push(`${text}@${font.size}`);
        return {
          image: { width: 2, height: 1, rgba: new Uint8Array(8) },
          width: 40,
          height: 15,
          baseline: 12,
        };
      },
    });
    expect(calls).toEqual(['Студенты@12']);
    // Centred on x = 10, baseline at y = 20.
    expect(ops).toContain('40 0 0 -15 -10 23 cm\n/Im0 Do');
  });

  it('approximates gradients, applies rect clip paths and embeds images', () => {
    const writer = new PdfWriter();
    const ops = svgToPdf(
      parse(`<svg xmlns="http://www.w3.org/2000/svg">
        <defs>
          <clipPath id="c"><rect x="1" y="2" width="30" height="40"/></clipPath>
          <linearGradient id="g"><stop style="stop-color:rgb(0, 0, 255);stop-opacity:0.4"/><stop style="stop-color:rgb(0, 0, 255);stop-opacity:0"/></linearGradient>
        </defs>
        <g clip-path="url(#c)"><path d="M0 0H10V10Z" style="fill:url(#g)"/></g>
        <image x="0" y="0" width="20" height="10" href="data:image/png;base64,AAAA"/>
      </svg>`),
      {
        writer,
        images: new Map([
          ['data:image/png;base64,AAAA', { width: 1, height: 1, rgba: new Uint8Array(4) }],
        ]),
      },
    );
    expect(ops).toContain('1 2 30 40 re\nW n');
    expect(ops).toContain('0 0 1 rg');
    expect(ops).toContain('/GS0 gs'); // mean stop opacity 0.2
    expect(ops).toContain('20 0 0 -10 0 10 cm\n/Im0 Do');
  });
});

describe('pdf document', () => {
  it('lays out paper sizes, orientation, margins and the title', () => {
    const a4 = pdfLayout(640, 320);
    expect(a4.pageWidth).toBeCloseTo(841.89); // wide chart → landscape
    expect(a4.scale).toBeCloseTo((841.89 - 72) / 640);
    expect(a4.titleY).toBeNull();
    const portrait = pdfLayout(640, 320, { page: 'letter', orientation: 'portrait', margin: 50 });
    expect([portrait.pageWidth, portrait.pageHeight]).toEqual([612, 792]);
    expect(portrait.x).toBe(50);
    const fit = pdfLayout(400, 200, { page: 'fit', margin: 10, title: 'Revenue' });
    expect(fit.scale).toBe(0.75);
    expect(fit.pageWidth).toBe(320);
    expect(fit.titleY).toBe(26);
    expect(fit.y).toBeCloseTo(10 + 16 * 1.2 + 12);
    const custom = pdfLayout(100, 100, { page: { width: 300, height: 200 }, margin: 0 });
    expect(custom.scale).toBe(2);
    expect(custom.x).toBe(50);
  });

  it('writes a valid, compressed PDF with fonts, transparency, images and metadata', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">
      <rect width="200" height="100" fill="#ffffff"/>
      <path d="M10 90L190 10" style="fill:none;stroke:rgba(37, 99, 235, 0.8);stroke-width:2px"/>
      <text x="10" y="20" style="font-size:12px;fill:rgb(15, 17, 21)">Growth (%)</text>
    </svg>`;
    const raw = await svgToPdfBytes(
      svg,
      200,
      100,
      { title: 'Рост — 2025', page: 'fit' },
      {},
      false,
    );
    const pdf = latin1(raw);
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.endsWith('%%EOF\n')).toBe(true);
    checkXref(pdf);
    expect(pdf).toContain('/BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding');
    expect(pdf).toContain('/BaseFont /Helvetica ');
    expect(pdf).toContain('/Type /ExtGState /ca 1 /CA 0.8');
    // Title in the document properties as UTF-16BE.
    expect(pdf).toContain('/Title <FEFF0420043E044104420020201400200032003000320035>');
    const [content] = contents(raw);
    expect(content).toContain('(Growth \\(%\\)) Tj');
    expect(content).toContain('1 0 0 -1 0 '); // flipped page
    expect(content).toContain('(???? \\227 2025) Tj'); // no rasteriser here: "?"; em dash in WinAnsi

    const packed = await svgToPdfBytes(
      svg,
      200,
      100,
      {},
      {
        raster: { width: 2, height: 1, rgba: new Uint8Array([255, 0, 0, 255, 0, 0, 255, 128]) },
      },
    );
    const text = latin1(packed);
    checkXref(text);
    expect(text).toContain('/Filter /FlateDecode');
    // Vector by default: the raster hook is only used in raster mode.
    expect(text).not.toContain('/Subtype /Image');
    const raster = latin1(
      await svgToPdfBytes(
        svg,
        200,
        100,
        { mode: 'raster' },
        {
          raster: { width: 2, height: 1, rgba: new Uint8Array([255, 0, 0, 255, 0, 0, 255, 128]) },
        },
      ),
    );
    checkXref(raster);
    expect(raster).toMatch(/\/Subtype \/Image \/Width 2 \/Height 1 [^]*\/SMask \d+ 0 R/);
    expect(raster).toContain('/ColorSpace /DeviceGray');
  });

  it('rejects SVG that does not parse', async () => {
    await expect(svgToPdfBytes('<svg', 10, 10)).rejects.toThrow(/could not be parsed/);
  });
});
