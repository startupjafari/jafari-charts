/**
 * Stacking offsets:
 * - `zero`: values accumulate from zero in series order (negatives subtract).
 * - `diverging`: positives stack upwards and negatives downwards from zero, so
 *   mixed-sign data never overlaps (default for bars).
 * - `expand`: like diverging, but each column is normalised so the magnitudes sum
 *   to 1 (percentage stacking).
 */
export type StackOffset = 'zero' | 'diverging' | 'expand';

/** Result of `stack`: the bounds of every series' layer. */
export interface StackResult {
  /** Lower bound of each series per index. */
  y0: Float64Array[];
  /** Upper bound of each series per index. */
  y1: Float64Array[];
}

/**
 * Stacks columnar series. Missing values (NaN) contribute zero height but keep
 * their position, so the stack never shifts when a value is absent.
 */
export function stack(
  series: readonly ArrayLike<number>[],
  offset: StackOffset = 'diverging',
): StackResult {
  const m = series.length;
  let n = 0;
  for (const s of series) if (s.length > n) n = s.length;
  const y0 = series.map(() => new Float64Array(n));
  const y1 = series.map(() => new Float64Array(n));
  // Series by series (sequential memory access), with running totals per position.
  const pos = new Float64Array(n);
  const neg = offset === 'zero' ? pos : new Float64Array(n);
  let scale: Float64Array | null = null;
  if (offset === 'expand') {
    scale = new Float64Array(n);
    for (let s = 0; s < m; s++) {
      const col = series[s] as ArrayLike<number>;
      for (let i = 0; i < col.length; i++) {
        const v = col[i] as number;
        if (v - v === 0) scale[i] = (scale[i] as number) + Math.abs(v);
      }
    }
    for (let i = 0; i < n; i++) {
      const total = scale[i] as number;
      scale[i] = total > 0 ? 1 / total : 0;
    }
  }
  for (let s = 0; s < m; s++) {
    const col = series[s] as ArrayLike<number>;
    const lo = y0[s] as Float64Array;
    const hi = y1[s] as Float64Array;
    const len = col.length;
    for (let i = 0; i < n; i++) {
      const raw = i < len ? (col[i] as number) : Number.NaN;
      const v = raw - raw === 0 ? (scale ? raw * (scale[i] as number) : raw) : 0;
      if (v >= 0 || offset === 'zero') {
        const at = pos[i] as number;
        lo[i] = at;
        hi[i] = pos[i] = at + v;
      } else {
        const at = neg[i] as number;
        hi[i] = at;
        lo[i] = neg[i] = at + v;
      }
    }
  }
  return { y0, y1 };
}

/** Converts values to their share of the column total (0–1). Totals of zero yield zeros. */
export function toShares(values: ArrayLike<number>): Float64Array {
  const out = new Float64Array(values.length);
  let total = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    if (Number.isFinite(v) && v > 0) total += v;
  }
  if (total === 0) return out;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    out[i] = Number.isFinite(v) && v > 0 ? v / total : 0;
  }
  return out;
}

/** Sum of the finite values (gaps are skipped). */
export function sum(values: ArrayLike<number>): number {
  let total = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    if (Number.isFinite(v)) total += v;
  }
  return total;
}
