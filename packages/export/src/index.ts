/**
 * @startupjafari/charts-export — SVG, PNG, WebP, PDF, CSV and JSON export.
 * Import it on demand so it never enlarges the main bundle:
 *
 * ```ts
 * const { exportChart } = await import('@startupjafari/charts/export');
 * await exportChart(chartElement, { format: 'png', scale: 2, filename: 'growth' });
 * ```
 */
import { toCsvBlob, type CsvOptions } from './csv';
import { chartSeries, toJsonBlob, type JsonExportOptions } from './json';
import { toPdfBlob, type PdfExportOptions } from './pdf';
import { toPngBlob, toSvgBlob, toWebpBlob, type RasterExportOptions } from './raster';

export { chartToSvg } from './svg';
export type { ExportBackground, SvgExportOptions } from './svg';
export { toSvgBlob, toPngBlob, toWebpBlob, isWebpSupported } from './raster';
export type { RasterExportOptions } from './raster';
export { toCsv, toCsvBlob } from './csv';
export type { CsvColumn, CsvOptions } from './csv';
export { chartToPdf, toPdfBlob, svgToPdfBytes, pdfLayout } from './pdf';
export type { PdfExportOptions, PdfPageSize, PdfMargin, PdfLayout } from './pdf';
export { toJson, toJsonBlob, chartJson, chartSeries } from './json';
export type { ChartJson, JsonColumnType, JsonExportOptions, JsonSeries } from './json';

/** Triggers a browser download for a blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** File format of `exportChart`. */
export type ExportFormat = 'svg' | 'png' | 'webp' | 'pdf' | 'csv' | 'json';

/** Options of `exportChart`. */
export interface ExportChartOptions<
  T extends object = Record<string, unknown>,
> extends RasterExportOptions {
  /** File format. */
  format: ExportFormat;
  /** File name without extension (default "chart"). */
  filename?: string;
  /** Source data, required for CSV and JSON. */
  data?: readonly T[];
  /** CSV options (columns, delimiter, BOM). */
  csv?: CsvOptions<T>;
  /** PDF options (page, orientation, margins, title, vector or raster). */
  pdf?: Omit<PdfExportOptions, keyof RasterExportOptions>;
  /**
   * JSON options (columns, series, title, meta). Series metadata and the title are read from
   * the rendered chart's legend and accessible name when not given.
   */
  json?: JsonExportOptions<T>;
  /** Download the file (default true); `false` only returns the blob. */
  download?: boolean;
}

/**
 * Exports a rendered chart (any element inside or containing `.jc-root`): downloads the
 * file unless `download` is false, and resolves with the blob.
 */
export async function exportChart<T extends object>(
  target: Element,
  options: ExportChartOptions<T>,
): Promise<Blob> {
  const { format, filename = 'chart', download = true } = options;
  let blob: Blob;
  switch (format) {
    case 'svg':
      blob = toSvgBlob(target, options);
      break;
    case 'png':
      blob = await toPngBlob(target, options);
      break;
    case 'webp':
      blob = await toWebpBlob(target, options);
      break;
    case 'pdf':
      blob = await toPdfBlob(target, { ...options, ...options.pdf });
      break;
    case 'csv':
      if (!options.data) throw new Error('CSV export needs `data`.');
      blob = toCsvBlob(options.data, options.csv);
      break;
    case 'json': {
      if (!options.data) throw new Error('JSON export needs `data`.');
      const dom = chartSeries(target);
      blob = toJsonBlob(options.data, {
        ...(dom.title ? { title: dom.title } : {}),
        series: dom.series,
        ...options.json,
      });
      break;
    }
  }
  if (download) downloadBlob(blob, `${filename}.${format}`);
  return blob;
}
