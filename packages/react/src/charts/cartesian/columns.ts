import type { DimensionType } from '@startupjafari/charts-core';
import { markAppendOnly, readColumns, type ColumnRead } from '@startupjafari/charts-core/internal';

/**
 * Columns of an `incremental` chart, kept between renders so that new rows at the end of
 * `data` (and rows dropped from its start) are read alone: appending N rows to M costs
 * O(N) instead of O(M).
 *
 * The columns live in buffers with spare room. A render gets views of the live range
 * `[start, end)`; new rows are written after `end`, which no earlier view covers, and a
 * buffer that runs out of room is replaced by a new one (never rewritten). So every view
 * handed out keeps its values, even while an older render or an animation still reads it.
 */
export interface ColumnStore {
  /** Rows the columns were read from. */
  data: readonly object[];
  /** x type, x key and series keys: a change reads everything again. */
  key: string;
  /** The x column, then one column per series. */
  buffers: Float64Array[];
  start: number;
  end: number;
}

export interface ReadResult {
  values: Float64Array;
  columns: Float64Array[];
}

/**
 * A column buffer of this chart: never written to again except after its live end
 * (appends), so the core may keep summaries of it (`markAppendOnly`).
 */
function column(length: number): Float64Array {
  const c = new Float64Array(length);
  markAppendOnly(c.buffer);
  return c;
}

/** Spare room for appends: half the rows, at least 1 024. */
const capacityFor = (n: number) => n + Math.max(1024, n >> 1);

/** The x column (none when `xKey` is null: categories), then the series columns. */
function reads(
  xKey: string | null,
  type: DimensionType,
  keys: readonly string[],
  buffers: readonly Float64Array[],
): ColumnRead<object>[] {
  const out: ColumnRead<object>[] = keys.map((k, i) => ({
    accessor: k as never,
    kind: 'number',
    out: buffers[i + 1]!,
  }));
  if (xKey !== null)
    out.unshift({
      accessor: xKey as never,
      kind: type === 'time' ? 'time' : 'number',
      out: buffers[0]!,
    });
  return out;
}

function views(store: ColumnStore): ReadResult {
  const [x, ...ys] = store.buffers.map((b) => b.subarray(store.start, store.end));
  return { values: x!, columns: ys };
}

/** True when the values ascend and are all finite (rows that can be appended to). */
function appendable(values: Float64Array): boolean {
  let prev = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    if (!(v >= prev) || v === Number.POSITIVE_INFINITY) return false;
    prev = v;
  }
  return true;
}

/** The store after appending the new rows of `data`, or `null` when `data` does not continue it. */
function append(
  store: ColumnStore,
  data: readonly object[],
  xKey: string,
  type: DimensionType,
  keys: readonly string[],
): ColumnStore | null {
  const old = store.data;
  const m = old.length;
  if (data === old) return store;
  if (!data.length || !m) return null;
  // Rows dropped from the start: the first row of `data` is row `dropped` of the old rows.
  let dropped = 0;
  while (dropped < m && old[dropped] !== data[0]) dropped++;
  const kept = m - dropped;
  const added = data.length - kept;
  if (kept <= 0 || added < 0 || data[kept - 1] !== old[m - 1]) return null;

  let { buffers, start } = store;
  const live = store.end - start - dropped;
  start += dropped;
  if (start + live + added > buffers[0]!.length) {
    // Out of room: copy the live rows into new buffers (old views keep the old ones).
    const capacity = capacityFor(live + added);
    buffers = buffers.map((b) => {
      const next = column(capacity);
      next.set(b.subarray(start, start + live));
      return next;
    });
    start = 0;
  }
  const end = start + live;
  readColumns(data, reads(xKey, type, keys, buffers), kept, data.length, end);
  // New x values must continue the order (and be valid): otherwise read everything again.
  const next: ColumnStore = { data, key: store.key, buffers, start, end: end + added };
  return appendable(buffers[0]!.subarray(end - 1, end + added)) ? next : null;
}

/**
 * Reads the columns of one chart from its rows. With `incremental`, the columns are kept
 * (with spare room) between calls, and rows that continue the previous `data` are read
 * alone. `appendable`: the columns are views of the kept store, sorted by x.
 */
export type ColumnReader = (
  data: readonly object[],
  /** x type, x key and series keys: a change reads everything again. */
  key: string,
  /** `null` for category x (no x column). */
  xKey: string | null,
  type: DimensionType,
  keys: readonly string[],
  incremental: boolean,
) => ReadResult & { appendable: boolean };

export function createColumnReader(): ColumnReader {
  let store: ColumnStore | null = null;
  return (data, key, xKey, type, keys, incremental) => {
    const inc = incremental && xKey !== null;
    const appended = inc && store?.key === key ? append(store, data, xKey, type, keys) : null;
    if (appended) {
      store = appended;
      return { ...views(appended), appendable: true };
    }
    const n = data.length;
    const capacity = inc ? capacityFor(n) : n;
    const buffers = [xKey === null ? 0 : capacity, ...keys.map(() => capacity)].map(column);
    readColumns(data, reads(xKey, type, keys, buffers), 0, n, 0);
    const next: ColumnStore = { data, key, buffers, start: 0, end: n };
    const result = views(next);
    store = inc && appendable(result.values) ? next : null;
    return { ...result, appendable: store !== null };
  };
}
