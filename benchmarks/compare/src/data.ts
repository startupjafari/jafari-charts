/**
 * Seeded datasets shared by every library page, so all of them draw exactly the same numbers.
 * Columns (Float64Array) are the neutral form; each adapter converts them to its library's
 * native input before any timing starts.
 */
export type ChartKind = 'line' | 'area' | 'bar' | 'scatter';

export interface Columns {
  x: Float64Array;
  y: Float64Array;
}

/** Park–Miller minimal standard generator: identical sequence in every page and run. */
export function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * `n` points; x is always increasing (uPlot requires it and the pan script relies on it).
 * Line, area and bar: x = index, y = random walk. Scatter: x = index plus jitter, y = a noisy
 * two-band cloud.
 */
export function makeColumns(kind: ChartKind, n: number, seed: number): Columns {
  const r = rng(seed);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  if (kind === 'scatter') {
    for (let i = 0; i < n; i++) {
      x[i] = i + r() * 0.9;
      const band = r() < 0.5 ? 30 : 70;
      // Sum of three uniforms: a cheap bell curve.
      y[i] = band + (r() + r() + r() - 1.5) * 12 + Math.sin(i / 2000) * 6;
    }
  } else {
    let v = 500;
    for (let i = 0; i < n; i++) {
      v += (r() - 0.5) * 20;
      x[i] = i;
      y[i] = kind === 'bar' ? Math.abs(v) : v;
    }
  }
  return { x, y };
}
