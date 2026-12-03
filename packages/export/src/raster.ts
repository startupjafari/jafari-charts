import { chartToSvg, type SvgExportOptions } from './svg';

/** Options of PNG and WebP export. */
export interface RasterExportOptions extends SvgExportOptions {
  /** Pixel density multiplier: 1, 2 or 3 (default 2). */
  scale?: number;
  /** WebP quality 0–1 (the browser's default when omitted; ignored for PNG). */
  quality?: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not rasterise the chart SVG'));
    img.src = url;
  });
}

/**
 * Draws the exported SVG of a chart onto a canvas at `scale` × its size.
 *
 * @internal Shared by the PNG/WebP and PDF exports.
 */
export async function chartToCanvas(
  target: Element,
  options: RasterExportOptions,
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const { svg, width, height } = chartToSvg(target, options);
  const scale = Math.max(0.5, Math.min(4, options.scale ?? 2));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is not available');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return { canvas, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function rasterize(
  target: Element,
  type: 'image/png' | 'image/webp',
  options: RasterExportOptions,
): Promise<Blob> {
  const { canvas } = await chartToCanvas(target, options);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`${type} encoding failed`))),
      type,
      options.quality,
    ),
  );
}

/** The chart as a standalone SVG file (styles inlined). */
export function toSvgBlob(target: Element, options: SvgExportOptions = {}): Blob {
  return new Blob([chartToSvg(target, options).svg], { type: 'image/svg+xml;charset=utf-8' });
}

/** The chart as a PNG image, rendered at `scale` × its size. */
export function toPngBlob(target: Element, options: RasterExportOptions = {}): Promise<Blob> {
  return rasterize(target, 'image/png', options);
}

/** True when the browser can encode WebP from a canvas. */
export function isWebpSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  return c.toDataURL('image/webp').startsWith('data:image/webp');
}

/** The chart as a WebP image; rejects where the browser cannot encode WebP (`isWebpSupported`). */
export function toWebpBlob(target: Element, options: RasterExportOptions = {}): Promise<Blob> {
  if (!isWebpSupported())
    return Promise.reject(new Error('WebP export is not supported in this browser'));
  return rasterize(target, 'image/webp', options);
}
