import type { Rgba } from './pdf/color';
import { encodeWinAnsi, isWinAnsi } from './pdf/fonts';
import { svgToPdf, type RasterText, type TextFont } from './pdf/svg-to-pdf';
import { num, pdfString, PdfWriter, type PdfImage } from './pdf/writer';
import { chartToCanvas, type RasterExportOptions } from './raster';
import { chartToSvg } from './svg';

/** Page sizes in points (1/72 inch). */
const PAGES = {
  a4: [595.28, 841.89],
  a3: [841.89, 1190.55],
  letter: [612, 792],
  legal: [612, 1008],
} as const;

/**
 * Page size of a PDF export: a paper name, `'fit'` (the page is the chart plus the margins)
 * or a custom size in points (1/72 inch; 1 CSS px = 0.75 pt).
 */
export type PdfPageSize = keyof typeof PAGES | 'fit' | { width: number; height: number };

/** Margins in points: one value for every side, or per side. */
export type PdfMargin = number | { top?: number; right?: number; bottom?: number; left?: number };

/** Options of `chartToPdf` and `toPdfBlob`. */
export interface PdfExportOptions extends RasterExportOptions {
  /** Paper (default `'a4'`). */
  page?: PdfPageSize;
  /**
   * Orientation of a paper size: `'auto'` (default) turns the page to landscape for a chart
   * wider than tall. Ignored for `'fit'` and custom sizes.
   */
  orientation?: 'portrait' | 'landscape' | 'auto';
  /** Margins, pt (default 36 = half an inch). */
  margin?: PdfMargin;
  /** Heading above the chart; also the document title in the PDF properties. */
  title?: string;
  /** Author in the PDF properties. */
  author?: string;
  /**
   * `'vector'` (default): shapes and Latin text stay sharp at any zoom; text the built-in
   * PDF fonts cannot show (Cyrillic, CJK…) is embedded as a high-resolution image and
   * canvas-rendered layers as images. `'raster'`: the whole chart as one image at `scale`.
   */
  mode?: 'vector' | 'raster';
}

/** Where the chart sits on the page (points, origin top-left). */
export interface PdfLayout {
  pageWidth: number;
  pageHeight: number;
  /** Chart box: left, top, scale (pt per px). */
  x: number;
  y: number;
  scale: number;
  /** Baseline of the title, or null without a title. */
  titleY: number | null;
}

const TITLE_SIZE = 16;
const TITLE_GAP = 12;
const PX = 0.75; // 1 CSS px in points

function margins(m: PdfMargin | undefined) {
  if (typeof m === 'number' || m === undefined) {
    const v = m ?? 36;
    return { top: v, right: v, bottom: v, left: v };
  }
  return { top: m.top ?? 36, right: m.right ?? 36, bottom: m.bottom ?? 36, left: m.left ?? 36 };
}

/** Computes the page size and the chart's position for a chart of `width × height` px. */
export function pdfLayout(
  width: number,
  height: number,
  options: PdfExportOptions = {},
): PdfLayout {
  const m = margins(options.margin);
  const head = options.title ? TITLE_SIZE * 1.2 + TITLE_GAP : 0;
  const page = options.page ?? 'a4';
  let pageWidth: number;
  let pageHeight: number;
  if (page === 'fit') {
    pageWidth = width * PX + m.left + m.right;
    pageHeight = height * PX + m.top + m.bottom + head;
  } else if (typeof page === 'object') {
    pageWidth = page.width;
    pageHeight = page.height;
  } else {
    const [w, h] = PAGES[page];
    const orientation = options.orientation ?? 'auto';
    const landscape = orientation === 'landscape' || (orientation === 'auto' && width > height);
    pageWidth = landscape ? h : w;
    pageHeight = landscape ? w : h;
  }
  const availW = Math.max(1, pageWidth - m.left - m.right);
  const availH = Math.max(1, pageHeight - m.top - m.bottom - head);
  const scale =
    page === 'fit' ? PX : Math.min(availW / Math.max(1, width), availH / Math.max(1, height));
  return {
    pageWidth,
    pageHeight,
    x: m.left + (availW - width * scale) / 2,
    y: m.top + head,
    scale,
    titleY: options.title ? m.top + TITLE_SIZE : null,
  };
}

/** Browser services the converter uses when they exist (canvas text, colours, images). */
export interface PdfHooks {
  rasterText?: (text: string, font: TextFont) => RasterText | null;
  resolveColor?: (css: string) => Rgba | null;
  images?: ReadonlyMap<string, PdfImage>;
  /** The chart drawn as pixels, for `mode: 'raster'`. */
  raster?: PdfImage;
}

/**
 * Builds a PDF from a standalone SVG document (as `chartToSvg` writes it) of `width × height`
 * px. Works without a browser layout (only `DOMParser` is needed); `chartToPdf` adds the
 * browser services (text rasterisation, canvas layers, colour resolution).
 */
export async function svgToPdfBytes(
  svg: string,
  width: number,
  height: number,
  options: PdfExportOptions = {},
  hooks: PdfHooks = {},
  compress = true,
): Promise<Uint8Array> {
  const layout = pdfLayout(width, height, options);
  const writer = new PdfWriter();
  writer.compress = compress;
  // Content uses a top-left origin in points: flip the page once.
  const ops: string[] = [`1 0 0 -1 0 ${num(layout.pageHeight)} cm`];
  const m = margins(options.margin);
  if (options.title && layout.titleY !== null) {
    const title = options.title;
    const raster = !isWinAnsi(title)
      ? hooks.rasterText?.(title, {
          family: 'Helvetica, Arial, sans-serif',
          size: TITLE_SIZE,
          weight: 600,
          color: '#111827',
        })
      : null;
    if (raster) {
      ops.push(
        'q',
        `${num(raster.width)} 0 0 ${num(-raster.height)} ${num(m.left)} ${num(layout.titleY - raster.baseline + raster.height)} cm`,
        `/${writer.image(raster.image)} Do`,
        'Q',
      );
    } else {
      ops.push(
        'BT',
        `/${writer.font(true)} ${TITLE_SIZE} Tf`,
        '0.067 0.094 0.153 rg',
        `1 0 0 -1 ${num(m.left)} ${num(layout.titleY)} Tm`,
        `${pdfString(encodeWinAnsi(title))} Tj`,
        'ET',
      );
    }
  }
  ops.push(
    'q',
    `${num(layout.scale)} 0 0 ${num(layout.scale)} ${num(layout.x)} ${num(layout.y)} cm`,
  );
  if (options.mode === 'raster' && hooks.raster) {
    ops.push(
      `${num(width)} 0 0 ${num(-height)} 0 ${num(height)} cm`,
      `/${writer.image(hooks.raster)} Do`,
    );
  } else {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw new Error('The chart SVG could not be parsed.');
    ops.push(
      `0 0 ${num(width)} ${num(height)} re W n`,
      svgToPdf(doc.documentElement, {
        writer,
        ...(hooks.rasterText ? { rasterText: hooks.rasterText } : {}),
        ...(hooks.resolveColor ? { resolveColor: hooks.resolveColor } : {}),
        ...(hooks.images ? { images: hooks.images } : {}),
      }),
    );
  }
  ops.push('Q');
  writer.addPage(layout.pageWidth, layout.pageHeight, ops.join('\n'));
  return writer.toBytes({
    ...(options.title ? { title: options.title } : {}),
    ...(options.author ? { author: options.author } : {}),
  });
}

function pixels(canvas: HTMLCanvasElement): PdfImage {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  return { width: canvas.width, height: canvas.height, rgba: data };
}

function browserHooks(scale: number): Required<Pick<PdfHooks, 'rasterText' | 'resolveColor'>> {
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  return {
    resolveColor(css) {
      if (!pctx) return null;
      pctx.clearRect(0, 0, 1, 1);
      pctx.fillStyle = '#000';
      pctx.fillStyle = css;
      pctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = pctx.getImageData(0, 0, 1, 1).data;
      return { r: r / 255, g: g / 255, b: b / 255, a: a / 255 };
    },
    rasterText(text, font) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const spec = `${font.weight} ${font.size}px ${font.family}`;
      ctx.font = spec;
      const metrics = ctx.measureText(text);
      const ascent = metrics.fontBoundingBoxAscent || font.size * 0.92;
      const descent = metrics.fontBoundingBoxDescent || font.size * 0.25;
      const width = Math.max(1, metrics.width);
      const height = ascent + descent;
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      ctx.scale(scale, scale);
      ctx.font = spec;
      ctx.fillStyle = font.color.startsWith('url(') ? '#000' : font.color;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(text, 0, ascent);
      return {
        image: pixels(canvas),
        width: canvas.width / scale,
        height: canvas.height / scale,
        baseline: ascent,
      };
    },
  };
}

function decodeImage(href: string): Promise<PdfImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx || !canvas.width || !canvas.height) return resolve(null);
      ctx.drawImage(img, 0, 0);
      resolve(pixels(canvas));
    };
    img.onerror = () => resolve(null);
    img.src = href;
  });
}

/**
 * Exports a rendered chart as a one-page PDF. Vector by default: shapes, axes and Latin
 * text stay sharp; see `PdfExportOptions.mode`. No dependencies: the file is written by a
 * small built-in PDF writer using the standard Helvetica fonts.
 */
export async function chartToPdf(
  target: Element,
  options: PdfExportOptions = {},
): Promise<Uint8Array> {
  const { svg, width, height } = chartToSvg(target, options);
  const scale = Math.max(1, Math.min(4, options.scale ?? 2));
  const hooks: PdfHooks = browserHooks(scale * 2);
  if (options.mode === 'raster') {
    const { canvas } = await chartToCanvas(target, { ...options, scale });
    hooks.raster = pixels(canvas);
  } else {
    const hrefs = [...svg.matchAll(/<image[^>]*?\shref="([^"]+)"/g)].map((m) => m[1] as string);
    const images = new Map<string, PdfImage>();
    for (const raw of hrefs) {
      const href = raw.replace(/&amp;/g, '&');
      const img = await decodeImage(href);
      if (img) images.set(href, img);
    }
    hooks.images = images;
  }
  return svgToPdfBytes(svg, width, height, options, hooks);
}

/** `chartToPdf` as an `application/pdf` blob. */
export async function toPdfBlob(target: Element, options: PdfExportOptions = {}): Promise<Blob> {
  const bytes = await chartToPdf(target, options);
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
