import { bisectLeft } from '../algorithms/search';
import { isAppendOnly } from './summary';

/**
 * Downsampling for large time series. Both algorithms are O(n), keep the first
 * and last points, and return *indices* into the original arrays so tooltips and
 * hit testing can still report exact source values.
 *
 * Gaps (NaN y values) are preserved: each defined segment is downsampled on its
 * own and one gap index is kept between segments.
 */

function segments(ys: ArrayLike<number>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let start = -1;
  for (let i = 0; i < ys.length; i++) {
    const ok = Number.isFinite(ys[i] as number);
    if (ok && start < 0) start = i;
    if (!ok && start >= 0) {
      out.push([start, i]);
      start = -1;
    }
  }
  if (start >= 0) out.push([start, ys.length]);
  return out;
}

function runSegmented(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  threshold: number,
  run: (
    xs: ArrayLike<number>,
    ys: ArrayLike<number>,
    from: number,
    to: number,
    budget: number,
    out: number[],
  ) => void,
): Uint32Array {
  const n = ys.length;
  if (threshold >= n || threshold <= 0) {
    const all = new Uint32Array(n);
    for (let i = 0; i < n; i++) all[i] = i;
    return all;
  }
  const segs = segments(ys);
  let defined = 0;
  for (const [a, b] of segs) defined += b - a;
  const out: number[] = [];
  segs.forEach(([a, b], si) => {
    if (si > 0) out.push(a - 1); // keep the gap marker
    const len = b - a;
    const budget = Math.max(2, Math.round((len / Math.max(1, defined)) * threshold));
    if (len <= budget) {
      for (let i = a; i < b; i++) out.push(i);
    } else {
      run(xs, ys, a, b, budget, out);
    }
  });
  return Uint32Array.from(out);
}

/**
 * Largest-Triangle-Three-Buckets (Steinarsson, 2013): keeps the points that best
 * preserve the visual shape of the series.
 */
export function lttb(xs: ArrayLike<number>, ys: ArrayLike<number>, threshold: number): Uint32Array {
  return runSegmented(xs, ys, threshold, (X, Y, from, to, budget, out) => {
    const len = to - from;
    const every = (len - 2) / (budget - 2);
    let a = from;
    out.push(a);
    for (let i = 0; i < budget - 2; i++) {
      let avgStart = from + Math.floor((i + 1) * every) + 1;
      let avgEnd = Math.min(from + Math.floor((i + 2) * every) + 1, to);
      if (avgStart >= avgEnd) {
        avgStart = Math.min(avgStart, to - 1);
        avgEnd = avgStart + 1;
      }
      let avgX = 0;
      let avgY = 0;
      for (let j = avgStart; j < avgEnd; j++) {
        avgX += X[j] as number;
        avgY += Y[j] as number;
      }
      const count = avgEnd - avgStart;
      avgX /= count;
      avgY /= count;

      const rangeStart = from + Math.floor(i * every) + 1;
      const rangeEnd = Math.min(from + Math.floor((i + 1) * every) + 1, to - 1);
      const ax = X[a] as number;
      const ay = Y[a] as number;
      let maxArea = -1;
      let next = rangeStart;
      for (let j = rangeStart; j < rangeEnd; j++) {
        const area = Math.abs(
          (ax - avgX) * ((Y[j] as number) - ay) - (ax - (X[j] as number)) * (avgY - ay),
        );
        if (area > maxArea) {
          maxArea = area;
          next = j;
        }
      }
      if (next !== a) out.push(next);
      a = next;
    }
    out.push(to - 1);
  });
}

/**
 * Min-max downsampling: splits the x range into `threshold / 4` buckets and keeps
 * the first, minimum, maximum and last point of each. Never loses a spike, which
 * makes it the right choice for monitoring data rendered at pixel density.
 */
export function minMaxDownsample(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  threshold: number,
): Uint32Array {
  return runSegmented(xs, ys, threshold, (X, Y, from, to, budget, out) => {
    const buckets = Math.max(1, Math.floor(budget / 4));
    const x0 = X[from] as number;
    const x1 = X[to - 1] as number;
    const span = x1 - x0 || 1;
    let bucket = -1;
    let first = -1;
    let last = -1;
    let min = -1;
    let max = -1;
    const flush = () => {
      if (first >= 0) pushRun(out, first, min, max, last);
    };
    for (let i = from; i < to; i++) {
      const b = Math.min(buckets - 1, Math.floor((((X[i] as number) - x0) / span) * buckets));
      if (b !== bucket) {
        flush();
        bucket = b;
        first = last = min = max = i;
      } else {
        last = i;
        if ((Y[i] as number) < (Y[min] as number)) min = i;
        if ((Y[i] as number) > (Y[max] as number)) max = i;
      }
    }
    flush();
  });
}

/** `'lttb'` keeps the visual shape; `'minmax'` keeps every extreme. */
export type DownsampleMethod = 'lttb' | 'minmax';

/** Indices of the points to keep (about `threshold`), by `lttb` or `minMaxDownsample`. */
export function downsample(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  threshold: number,
  method: DownsampleMethod = 'lttb',
): Uint32Array {
  return method === 'minmax' ? minMaxDownsample(xs, ys, threshold) : lttb(xs, ys, threshold);
}

/**
 * Bucket width for decimating a visible x span into about `buckets` buckets, rounded down
 * to a step of 2^(1/4) (19 %). Panning keeps the span, so it keeps the width and with it
 * every bucket (buckets are aligned to multiples of the width); zooming changes the
 * width in steps instead of at every frame. `NaN` for an empty or invalid span.
 *
 * @internal
 */
export function decimationWidth(span: number, buckets: number): number {
  const raw = span / Math.max(1, buckets);
  if (!(raw > 0) || !Number.isFinite(raw)) return Number.NaN;
  return 2 ** (Math.floor(Math.log2(raw) * 4) / 4);
}

/**
 * Min-max decimation of positions `from`–`to` (inclusive) on an x grid: buckets of
 * `width` data units aligned to multiples of `width`. Every run of defined values inside
 * a bucket keeps its first, lowest, highest and last point, so no spike is lost and the
 * line enters and leaves each bucket where the data does; where a value is missing (NaN)
 * after a defined one, that position is kept once as the gap. `xs` must be ascending.
 * O(to − from) with no allocation per point; returns ascending indices into `xs`.
 *
 * @internal
 */
export function minMaxGrid(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  from: number,
  to: number,
  width: number,
): Uint32Array {
  return Uint32Array.from(gridPass(xs, ys, from, to, width, false));
}

/** `minMaxGrid` as a plain list; `open`: the position before `from` holds a defined value. */
function gridPass(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  from: number,
  to: number,
  width: number,
  open: boolean,
): number[] {
  const out: number[] = [];
  let i = Math.max(0, from);
  const end = Math.min(to, xs.length - 1, ys.length - 1);
  while (i <= end) {
    const limit = (Math.floor((xs[i] as number) / width) + 1) * width;
    let first = -1;
    let last = -1;
    let lo = -1;
    let hi = -1;
    let loV = 0;
    let hiV = 0;
    // At least one position per bucket, even if rounding puts x on the limit.
    let j = i;
    do {
      const y = ys[j] as number;
      if (y - y === 0) {
        if (first < 0) {
          first = last = lo = hi = j;
          loV = hiV = y;
        } else {
          last = j;
          if (y < loV) {
            loV = y;
            lo = j;
          } else if (y > hiV) {
            hiV = y;
            hi = j;
          }
        }
        open = true;
      } else {
        if (first >= 0) {
          pushRun(out, first, lo, hi, last);
          first = -1;
        }
        if (open) out.push(j);
        open = false;
      }
      j++;
    } while (j <= end && (xs[j] as number) < limit);
    if (first >= 0) pushRun(out, first, lo, hi, last);
    i = j;
  }
  return out;
}

/** The last grid pass over an append-only column: its buckets, by position in the buffer. */
interface GridCache {
  xs: ArrayBufferLike;
  /** Position of the x view's start minus the y view's (both in their buffers). */
  shift: number;
  width: number;
  /** Buffer positions covered, inclusive. */
  from: number;
  to: number;
  /** Kept buffer positions, ascending. */
  kept: Uint32Array;
}
const grids = new WeakMap<ArrayBufferLike, GridCache>();

/**
 * `minMaxGrid` that reuses the buckets of its last pass over the same append-only columns
 * (see `markAppendOnly`) with the same width: a bucket inside both windows holds the same
 * values, so only the buckets at the edges are scanned again. Appending N points or
 * panning by N points costs O(N + buckets) instead of O(window).
 *
 * @internal
 */
export function minMaxGridReusing(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  from: number,
  to: number,
  width: number,
): Uint32Array {
  if (!isAppendOnly(xs) || !isAppendOnly(ys) || to < from)
    return minMaxGrid(xs, ys, from, to, width);
  const base = ys.byteOffset / 8;
  const shift = xs.byteOffset / 8 - base;
  const prev = grids.get(ys.buffer);
  let kept: number[] | null = null;
  if (prev && prev.xs === xs.buffer && prev.shift === shift && prev.width === width) {
    const o0 = Math.max(from, prev.from - base);
    const o1 = Math.min(to, prev.to - base);
    const firstBucket = Math.floor((xs[o0] as number) / width);
    const lastBucket = Math.floor((xs[o1] as number) / width);
    if (o1 > o0 && lastBucket - firstBucket >= 2) {
      // Buckets strictly between the edge ones lie inside both windows.
      const p1 = bisectLeft(xs, (firstBucket + 1) * width, o0, o1 + 1);
      const p2 = bisectLeft(xs, lastBucket * width, p1, o1 + 1);
      const head = gridPass(xs, ys, from, p1 - 1, width, false);
      const before = ys[p2 - 1] as number;
      const tail = gridPass(xs, ys, p2, to, width, before - before === 0);
      const a = bisectLeft(prev.kept, base + p1);
      const b = bisectLeft(prev.kept, base + p2, a);
      kept = head;
      for (let k = a; k < b; k++) kept.push((prev.kept[k] as number) - base);
      for (const t of tail) kept.push(t);
    }
  }
  const result = Uint32Array.from(kept ?? gridPass(xs, ys, from, to, width, false));
  const abs = new Uint32Array(result.length);
  for (let k = 0; k < result.length; k++) abs[k] = (result[k] as number) + base;
  grids.set(ys.buffer, {
    xs: xs.buffer,
    shift,
    width,
    from: base + from,
    to: base + to,
    kept: abs,
  });
  return result;
}

/** Appends first, min, max and last of a run in ascending order without repeats. */
function pushRun(out: number[], first: number, lo: number, hi: number, last: number): void {
  out.push(first);
  let prev = first;
  const a = lo < hi ? lo : hi;
  const b = lo < hi ? hi : lo;
  if (a !== prev) out.push((prev = a));
  if (b !== prev) out.push((prev = b));
  if (last !== prev) out.push(last);
}

/** Candidates per output point that the min-max pass keeps before LTTB (MinMaxLTTB). */
const PRESELECT = 4;

/** How `decimate` reduces a window. */
export interface DecimateOptions {
  /** About how many points to keep. */
  threshold: number;
  /** `'lttb'` (default) keeps the shape, `'minmax'` every extreme. */
  method?: DownsampleMethod;
  /**
   * The x span the bucket grid is derived from (see `decimationWidth`); default: the span
   * of the window. Pass the width of the visible domain so that panning keeps every bucket.
   */
  span?: number;
}

/** A window of a column (a view for typed arrays). */
function slice(values: ArrayLike<number>, from: number, to: number): ArrayLike<number> {
  return ArrayBuffer.isView(values)
    ? (values as Float64Array).subarray(from, to + 1)
    : Array.from({ length: to - from + 1 }, (_, k) => values[from + k] as number);
}

/** Adds `from` to local indices (in place). */
function shift(local: Uint32Array, from: number): Uint32Array {
  if (from) for (let k = 0; k < local.length; k++) local[k] = (local[k] as number) + from;
  return local;
}

/**
 * Indices (ascending, into `xs`) of the points to draw for positions `from`–`to`
 * (inclusive): every point when they fit `threshold`, otherwise
 *
 * - `'minmax'`: `minMaxGrid` with about `threshold / 4` buckets;
 * - `'lttb'`: LTTB on the window when it holds at most 4 × `threshold` points, else LTTB
 *   over a min-max preselection of about 4 × `threshold` points (MinMaxLTTB, Van Der
 *   Donckt et al. 2023): the shape of LTTB with every extreme kept, for one linear pass
 *   over the window instead of LTTB's two.
 *
 * Gaps (NaN values) are kept as gaps and isolated points as points. `xs` must be ascending.
 *
 * @internal
 */
export function decimate(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  from: number,
  to: number,
  options: DecimateOptions,
): Uint32Array {
  const count = to - from + 1;
  const threshold = Math.max(4, Math.floor(options.threshold));
  if (count <= 0) return new Uint32Array(0);
  if (count <= threshold) {
    const all = new Uint32Array(count);
    for (let k = 0; k < count; k++) all[k] = from + k;
    return all;
  }
  const minmax = options.method === 'minmax';
  if (!minmax && count <= PRESELECT * threshold)
    return shift(lttb(slice(xs, from, to), slice(ys, from, to), threshold), from);
  const span = options.span ?? (xs[to] as number) - (xs[from] as number);
  // No x span (every x equal): one bucket.
  const width = decimationWidth(span, minmax ? threshold / 4 : threshold) || Infinity;
  const pre = minMaxGridReusing(xs, ys, from, to, width);
  if (minmax || pre.length <= threshold) return pre;
  const px = new Float64Array(pre.length);
  const py = new Float64Array(pre.length);
  for (let k = 0; k < pre.length; k++) {
    px[k] = xs[pre[k] as number] as number;
    py[k] = ys[pre[k] as number] as number;
  }
  const picked = lttb(px, py, threshold);
  for (let k = 0; k < picked.length; k++) picked[k] = pre[picked[k] as number] as number;
  return picked;
}
