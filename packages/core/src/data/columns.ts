import { isDateString, toLabel, toNumber, toTime } from './values';

/** Reads a field by key or computes it with a function. */
export type Accessor<T, V = unknown> = (keyof T & string) | ((datum: T, index: number) => V);

/** Reads a datum's value through a key or an accessor function. */
export function access<T, V = unknown>(
  datum: T,
  accessor: Accessor<T, V>,
  index: number,
): V | unknown {
  return typeof accessor === 'function'
    ? accessor(datum, index)
    : (datum as Record<string, unknown>)[accessor];
}

/** Kind of an x / category dimension. */
export type DimensionType = 'number' | 'time' | 'category';

// Integer timestamps between 2000-01-01 and 2100-01-01 (ms) are read as time.
const EPOCH_MS_MIN = 946_684_800_000;
const EPOCH_MS_MAX = 4_102_444_800_000;

/**
 * Infers how the x dimension should be scaled from the first defined values.
 * Dates, ISO date strings and integer epoch-millisecond numbers become `time`.
 */
export function detectDimensionType<T>(data: readonly T[], accessor: Accessor<T>): DimensionType {
  let sawNumber = false;
  let allEpochMs = true;
  for (let i = 0, checked = 0; i < data.length && checked < 20; i++) {
    const v = access(data[i] as T, accessor, i);
    if (v === null || v === undefined) continue;
    checked++;
    if (v instanceof Date) return 'time';
    if (typeof v === 'string') return isDateString(v.trim()) ? 'time' : 'category';
    if (typeof v === 'number' || typeof v === 'bigint') {
      sawNumber = true;
      const n = Number(v);
      if (!Number.isInteger(n) || n < EPOCH_MS_MIN || n > EPOCH_MS_MAX) allEpochMs = false;
    } else return 'category';
  }
  if (!sawNumber) return 'category';
  return allEpochMs ? 'time' : 'number';
}

/** Extracts a numeric column as a Float64Array; invalid values become NaN (gaps). */
export function numericColumn<T>(data: readonly T[], accessor: Accessor<T>): Float64Array {
  const out = new Float64Array(data.length);
  readColumns(data, [{ accessor, kind: 'number', out }], 0, data.length, 0);
  return out;
}

/** Extracts a time column (epoch ms); invalid values become NaN. */
export function timeColumn<T>(data: readonly T[], accessor: Accessor<T>): Float64Array {
  const out = new Float64Array(data.length);
  readColumns(data, [{ accessor, kind: 'time', out }], 0, data.length, 0);
  return out;
}

/** One column to read with `readColumns`. */
export interface ColumnRead<T> {
  accessor: Accessor<T>;
  /** `number`: `toNumber`; `time`: `toTime` (epoch ms). Invalid values become NaN. */
  kind: 'number' | 'time';
  out: Float64Array;
}

/** A finite number as is; anything else through the coercion (NaN when invalid). */
const cell = (v: unknown, coerce: (value: unknown) => number): number =>
  typeof v === 'number' ? (v - v === 0 ? v : Number.NaN) : coerce(v);

const coercion = (kind: 'number' | 'time') => (kind === 'time' ? toTime : toNumber);

/**
 * Reads rows `[from, to)` of several columns into their `out` arrays, starting at `at`.
 * Key accessors are read up to four at a time in one pass over the rows (each row object
 * is visited once instead of once per column, about twice as fast on large arrays), and
 * finite numbers skip the coercion; accessor functions are called per row as usual.
 *
 * @internal
 */
export function readColumns<T>(
  data: readonly T[],
  columns: readonly ColumnRead<T>[],
  from: number,
  to: number,
  at: number,
): void {
  const keyed: ColumnRead<T>[] = [];
  for (const c of columns) {
    if (typeof c.accessor === 'function') {
      const fn = c.accessor;
      const coerce = coercion(c.kind);
      for (let i = from, k = at; i < to; i++, k++) c.out[k] = coerce(fn(data[i] as T, i));
    } else keyed.push(c);
  }
  for (let g = 0; g < keyed.length; g += 4) {
    const [c0, c1, c2, c3] = keyed.slice(g, g + 4) as [
      ColumnRead<T>,
      ColumnRead<T> | undefined,
      ColumnRead<T> | undefined,
      ColumnRead<T> | undefined,
    ];
    const k0 = c0.accessor as string;
    const k1 = c1?.accessor as string;
    const k2 = c2?.accessor as string;
    const k3 = c3?.accessor as string;
    const [f0, f1, f2, f3] = [c0, c1, c2, c3].map((c) => coercion(c?.kind ?? 'number')) as [
      (v: unknown) => number,
      (v: unknown) => number,
      (v: unknown) => number,
      (v: unknown) => number,
    ];
    const o0 = c0.out;
    const o1 = c1?.out;
    const o2 = c2?.out;
    const o3 = c3?.out;
    for (let i = from, k = at; i < to; i++, k++) {
      const row = (data[i] ?? {}) as Record<string, unknown>;
      o0[k] = cell(row[k0], f0);
      if (o1) o1[k] = cell(row[k1], f1);
      if (o2) o2[k] = cell(row[k2], f2);
      if (o3) o3[k] = cell(row[k3], f3);
    }
  }
}

/** Reads a column as display labels (`toLabel` of each value). */
export function labelColumn<T>(data: readonly T[], accessor: Accessor<T>): string[] {
  const out: string[] = new Array<string>(data.length);
  for (let i = 0; i < data.length; i++) out[i] = toLabel(access(data[i] as T, accessor, i));
  return out;
}

/** Count of finite values in a column. */
export function countDefined(values: ArrayLike<number>): number {
  let n = 0;
  for (let i = 0; i < values.length; i++) if (Number.isFinite(values[i] as number)) n++;
  return n;
}
