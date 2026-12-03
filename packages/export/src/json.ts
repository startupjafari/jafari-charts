/** Metadata of one series (or slice, group) in a JSON export. */
export interface JsonSeries {
  /** Data field of the series (e.g. the `yKey`), when known. */
  key?: string;
  /** Display name. */
  label: string;
  /** CSS colour as drawn. */
  color?: string;
  /** True when the series was hidden from the legend at export time. */
  hidden?: boolean;
}

/** Type of a data column, inferred from its values. */
export type JsonColumnType = 'number' | 'string' | 'date' | 'boolean' | 'mixed' | 'empty';

/** Document written by `toJson`. */
export interface ChartJson {
  /** Identifies the document shape. */
  format: 'jafari-charts';
  /** Version of the document shape. */
  version: 1;
  /** Chart title, when given. */
  title?: string;
  /** ISO time of the export (omitted with `timestamp: false`). */
  exportedAt?: string;
  /** Columns in order, with their inferred types. */
  columns: { key: string; type: JsonColumnType }[];
  /** Series metadata. */
  series: JsonSeries[];
  /** The rows (dates as ISO strings, non-finite numbers as null). */
  data: Record<string, unknown>[];
  /** Anything else the caller attached. */
  meta?: Record<string, unknown>;
}

/** Options of `toJson` and `toJsonBlob`. */
export interface JsonExportOptions<T> {
  /** Fields to include, in order (default: every field of the first row). */
  columns?: readonly (keyof T & string)[];
  /** Series metadata (`exportChart` reads it from the chart's legend when omitted). */
  series?: readonly JsonSeries[];
  /** Chart title. */
  title?: string;
  /** Extra metadata (units, source, filters…). */
  meta?: Record<string, unknown>;
  /** Include `exportedAt` (default true); a `Date` sets it explicitly. */
  timestamp?: boolean | Date;
  /** Indentation (default 2; 0 for one line). */
  space?: number;
}

function value(v: unknown): unknown {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.toISOString() : null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'function' || typeof v === 'symbol') return undefined;
  return v;
}

function kind(v: unknown): JsonColumnType | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return 'date';
  if (typeof v === 'number' || typeof v === 'bigint') return 'number';
  if (typeof v === 'boolean') return 'boolean';
  if (typeof v === 'string') return 'string';
  return 'mixed';
}

/** Builds the JSON export document (an object; `toJson` serialises it). */
export function chartJson<T extends object>(
  data: readonly T[],
  options: JsonExportOptions<T> = {},
): ChartJson {
  const keys: readonly string[] =
    options.columns ?? (Object.keys(data[0] ?? {}) as (keyof T & string)[]);
  const columns = keys.map((key) => {
    let type: JsonColumnType = 'empty';
    for (const row of data) {
      const k = kind((row as Record<string, unknown>)[key]);
      if (k === null) continue;
      type = type === 'empty' || type === k ? k : 'mixed';
      if (type === 'mixed') break;
    }
    return { key, type };
  });
  const rows = data.map((row) => {
    const out: Record<string, unknown> = {};
    for (const key of keys) {
      const v = value((row as Record<string, unknown>)[key]);
      if (v !== undefined) out[key] = v;
    }
    return out;
  });
  const ts = options.timestamp ?? true;
  return {
    format: 'jafari-charts',
    version: 1,
    ...(options.title ? { title: options.title } : {}),
    ...(ts === false ? {} : { exportedAt: (ts === true ? new Date() : ts).toISOString() }),
    columns,
    series: (options.series ?? []).map((s) => ({ ...s })),
    data: rows,
    ...(options.meta ? { meta: options.meta } : {}),
  };
}

/** Serialises the chart's data and series metadata as JSON. */
export function toJson<T extends object>(
  data: readonly T[],
  options: JsonExportOptions<T> = {},
): string {
  return `${JSON.stringify(chartJson(data, options), (_k, v: unknown) => value(v), options.space ?? 2)}\n`;
}

/** `toJson` as an `application/json` blob. */
export function toJsonBlob<T extends object>(
  data: readonly T[],
  options: JsonExportOptions<T> = {},
): Blob {
  return new Blob([toJson(data, options)], { type: 'application/json;charset=utf-8' });
}

/**
 * Series metadata of a rendered chart, read from its legend (label, colour, hidden state),
 * and its accessible title. Charts without a legend return no series.
 */
export function chartSeries(target: Element): { title?: string; series: JsonSeries[] } {
  const root = target.closest('.jc-root') ?? target.querySelector('.jc-root');
  if (!root) return { series: [] };
  const series = Array.from(root.querySelectorAll<HTMLElement>('.jc-legend-item')).map((item) => {
    const label = item.querySelector('.jc-legend-text')?.textContent ?? item.textContent ?? '';
    const swatch = item.querySelector('svg rect, svg line, svg path');
    const style = swatch ? getComputedStyle(swatch) : null;
    const color = style ? (swatch?.tagName === 'line' ? style.stroke : style.fill) : '';
    const hidden = item.getAttribute('aria-pressed') === 'false';
    return {
      label: label.trim(),
      ...(color && color !== 'none' ? { color } : {}),
      ...(hidden ? { hidden } : {}),
    };
  });
  const title = root.getAttribute('aria-label') ?? undefined;
  return { ...(title ? { title } : {}), series };
}
