import { tickIncrement } from '../scales/ticks';
import type { Extent } from '../types';

// ---------------------------------------------------------------------------------------------
// Histogram binning. The chart itself is a preset of the cartesian bar engine: one band per bin.
// ---------------------------------------------------------------------------------------------

/**
 * How bins are chosen: a rule for the number of bins (`'sturges'`, `'freedman-diaconis'`,
 * `'scott'`), a desired number of bins (rounded to nice widths), or explicit thresholds
 * (ascending bin edges, used as given).
 *
 * @internal
 */
export type HistogramBinning =
  'sturges' | 'freedman-diaconis' | 'scott' | number | readonly number[];

/** @internal */
export type HistogramNormalize = 'count' | 'percent' | 'density';

/** @internal */
export interface HistogramOptions {
  /** Default `'sturges'`. */
  bins?: HistogramBinning;
  /** Range to bin (default: the extent of every series). Values outside are not counted. */
  domain?: Extent;
  /**
   * `count` (default), `percent` (share of the series' binned values, 0–1) or `density`
   * (share per unit of x, so bins of different widths compare fairly; the areas sum to 1).
   */
  normalize?: HistogramNormalize;
}

/** @internal */
export interface HistogramResult {
  /** Bin edges, ascending: bin i spans `[thresholds[i], thresholds[i + 1])`, the last is closed. */
  thresholds: Float64Array;
  /** Raw counts per series and bin. */
  counts: Float64Array[];
  /** Plotted values per series and bin (counts, shares or densities, see `normalize`). */
  values: Float64Array[];
  /** Number of values counted in a bin, per series. */
  totals: number[];
  /** Number of finite values outside the thresholds (not counted), per series. */
  outside: number[];
}

function finiteSorted(values: ArrayLike<number>): Float64Array {
  let n = 0;
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    if (Number.isFinite(v)) out[n++] = v;
  }
  return out.subarray(0, n).sort();
}

/** Quantile `p` (0–1) of ascending values, linear interpolation (R-7, as in spreadsheets). */
function quantileSorted(sorted: Float64Array, p: number): number {
  const n = sorted.length;
  if (n === 0) return Number.NaN;
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const a = sorted[lo] as number;
  const b = sorted[Math.min(n - 1, lo + 1)] as number;
  return a + (b - a) * (h - lo);
}

/**
 * Sturges' rule: ⌈log2 n⌉ + 1 bins. Good for roughly normal data of moderate size.
 *
 * @internal
 */
export function thresholdSturges(count: number): number {
  return count > 0 ? Math.max(1, Math.ceil(Math.log2(count)) + 1) : 1;
}

/**
 * Freedman–Diaconis rule: bin width 2·IQR·n^(−1/3), robust to outliers. Returns the number of
 * bins over `[min, max]` (Sturges' rule when the IQR is zero).
 *
 * @internal
 */
export function thresholdFreedmanDiaconis(values: ArrayLike<number>): number {
  const sorted = finiteSorted(values);
  const n = sorted.length;
  if (n < 2) return 1;
  const iqr = quantileSorted(sorted, 0.75) - quantileSorted(sorted, 0.25);
  const span = (sorted[n - 1] as number) - (sorted[0] as number);
  if (!(span > 0)) return 1;
  if (!(iqr > 0)) return thresholdSturges(n);
  return Math.max(1, Math.ceil(span / ((2 * iqr) / Math.cbrt(n))));
}

/**
 * Scott's rule: bin width 3.49·σ·n^(−1/3) (normal reference). Returns the number of bins.
 *
 * @internal
 */
export function thresholdScott(values: ArrayLike<number>): number {
  const sorted = finiteSorted(values);
  const n = sorted.length;
  if (n < 2) return 1;
  let mean = 0;
  for (const v of sorted) mean += v;
  mean /= n;
  let ss = 0;
  for (const v of sorted) ss += (v - mean) ** 2;
  const sd = Math.sqrt(ss / (n - 1));
  const span = (sorted[n - 1] as number) - (sorted[0] as number);
  if (!(span > 0)) return 1;
  return Math.max(1, Math.ceil(span / ((3.49 * sd) / Math.cbrt(n))));
}

/**
 * Uniform bin edges with a nice width (1, 2 or 5 × 10^n) covering `[min, max]` in about
 * `count` bins. The first edge is at or below `min`, the last at or above `max`; a single value
 * gets one bin of width 1 around it.
 *
 * @internal
 */
export function niceThresholds(min: number, max: number, count: number): Float64Array {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return new Float64Array(0);
  if (min === max) {
    const lo = Math.floor(min);
    return Float64Array.of(lo, lo + 1);
  }
  const inc = tickIncrement(min, max, Math.max(1, count));
  if (inc === 0) return Float64Array.of(min, max);
  // Integer arithmetic on the step (negative increments encode 1/k) avoids drift.
  const edge = (i: number) => (inc > 0 ? i * inc : i / -inc);
  const index = (v: number) => (inc > 0 ? v / inc : v * -inc);
  const i0 = Math.floor(index(min) + 1e-9);
  let i1 = Math.ceil(index(max) - 1e-9);
  if (i1 <= i0) i1 = i0 + 1;
  const out = new Float64Array(i1 - i0 + 1);
  for (let i = i0; i <= i1; i++) out[i - i0] = edge(i) || 0;
  return out;
}

const MAX_RULE_BINS = 200;

/**
 * Bin edges for a binning option over values (several series share one set of bins).
 *
 * @internal
 */
export function histogramThresholds(
  series: readonly ArrayLike<number>[],
  bins: HistogramBinning = 'sturges',
  domain?: Extent,
): Float64Array {
  if (typeof bins === 'object') {
    const t = Float64Array.from(bins).filter((v) => Number.isFinite(v));
    t.sort();
    // Duplicate edges would make empty, zero-width bins.
    return t.filter((v, i) => i === 0 || v !== t[i - 1]);
  }
  const all: number[] = [];
  for (const s of series)
    for (let i = 0; i < s.length; i++) {
      const v = s[i] as number;
      if (Number.isFinite(v) && (!domain || (v >= domain[0] && v <= domain[1]))) all.push(v);
    }
  let min = domain ? domain[0] : Number.POSITIVE_INFINITY;
  let max = domain ? domain[1] : Number.NEGATIVE_INFINITY;
  if (!domain)
    for (const v of all) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return new Float64Array(0);
  // Rules can ask for thousands of bins on long-tailed data: at most MAX_RULE_BINS.
  const count =
    typeof bins === 'number'
      ? Math.max(1, Math.round(bins))
      : Math.min(
          MAX_RULE_BINS,
          bins === 'freedman-diaconis'
            ? thresholdFreedmanDiaconis(all)
            : bins === 'scott'
              ? thresholdScott(all)
              : thresholdSturges(all.length),
        );
  const t = niceThresholds(min, max, count);
  // A domain is used as given: clamp the outer edges to it.
  if (domain && t.length >= 2) {
    t[0] = Math.max(t[0] as number, domain[0]);
    t[t.length - 1] = Math.min(t[t.length - 1] as number, domain[1]);
  }
  return t;
}

/**
 * Index of the bin containing `value` for ascending edges (binary search), or -1 outside. Bins
 * are half-open `[a, b)` except the last, which includes its upper edge.
 *
 * @internal
 */
export function binIndex(thresholds: ArrayLike<number>, value: number): number {
  const m = thresholds.length - 1;
  if (m < 1 || !Number.isFinite(value)) return -1;
  if (value < (thresholds[0] as number) || value > (thresholds[m] as number)) return -1;
  if (value === thresholds[m]) return m - 1;
  let lo = 0;
  let hi = m;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((thresholds[mid] as number) <= value) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Bins one or more series of raw values on shared edges and normalises the counts.
 *
 * @internal
 */
export function computeHistogram(
  series: readonly ArrayLike<number>[],
  options: HistogramOptions = {},
): HistogramResult {
  const thresholds = histogramThresholds(series, options.bins, options.domain);
  const m = Math.max(0, thresholds.length - 1);
  const normalize = options.normalize ?? 'count';
  const counts: Float64Array[] = [];
  const values: Float64Array[] = [];
  const totals: number[] = [];
  const outside: number[] = [];
  for (const s of series) {
    const c = new Float64Array(m);
    let total = 0;
    let out = 0;
    for (let i = 0; i < s.length; i++) {
      const v = s[i] as number;
      if (!Number.isFinite(v)) continue;
      const b = binIndex(thresholds, v);
      if (b < 0) out++;
      else {
        c[b] = (c[b] as number) + 1;
        total++;
      }
    }
    const v = new Float64Array(m);
    for (let b = 0; b < m; b++) {
      const count = c[b] as number;
      const width = (thresholds[b + 1] as number) - (thresholds[b] as number);
      v[b] =
        normalize === 'count'
          ? count
          : total === 0
            ? 0
            : normalize === 'percent'
              ? count / total
              : width > 0
                ? count / total / width
                : 0;
    }
    counts.push(c);
    values.push(v);
    totals.push(total);
    outside.push(out);
  }
  return { thresholds, counts, values, totals, outside };
}
