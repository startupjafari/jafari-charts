import { describe, expect, it } from 'vitest';
import {
  binIndex,
  computeHistogram,
  histogramThresholds,
  niceThresholds,
  thresholdFreedmanDiaconis,
  thresholdScott,
  thresholdSturges,
} from './histogram';

const range = (n: number, f: (i: number) => number = (i) => i) =>
  Array.from({ length: n }, (_, i) => f(i));

describe('histogram: bin-count rules', () => {
  it("Sturges' rule is ⌈log2 n⌉ + 1", () => {
    expect(thresholdSturges(0)).toBe(1);
    expect(thresholdSturges(1)).toBe(1);
    expect(thresholdSturges(100)).toBe(8);
    expect(thresholdSturges(1000)).toBe(11);
  });

  it('Freedman–Diaconis uses the interquartile range', () => {
    // 0..99: IQR = 74.25 - 24.75 = 49.5, width = 2·49.5/∛100 ≈ 21.33, span 99 → 5 bins.
    expect(thresholdFreedmanDiaconis(range(100))).toBe(5);
    // An outlier leaves the bin width alone (the IQR ignores it): the span needs more bins.
    const withOutlier = [...range(100), 10_000];
    expect(thresholdFreedmanDiaconis(withOutlier)).toBeGreaterThan(400);
  });

  it('falls back to Sturges when the spread is zero', () => {
    expect(thresholdFreedmanDiaconis([5, 5, 5, 5])).toBe(1);
    expect(thresholdFreedmanDiaconis([1, 5, 5, 5, 5, 5, 5, 9])).toBe(thresholdSturges(8));
    expect(thresholdScott([3, 3, 3])).toBe(1);
  });

  it("Scott's rule follows the standard deviation", () => {
    // Uniform 0..999: σ ≈ 288.8, width = 3.49·σ/10 ≈ 100.8 → 10 bins over 999.
    expect(thresholdScott(range(1000))).toBe(10);
  });

  it('ignores missing values', () => {
    expect(thresholdFreedmanDiaconis([Number.NaN, ...range(100), Number.NaN])).toBe(5);
  });
});

describe('histogram: thresholds', () => {
  it('uses nice uniform widths covering the data', () => {
    expect(Array.from(niceThresholds(3, 97, 10))).toEqual([
      0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
    ]);
    expect(Array.from(niceThresholds(0, 1, 4))).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    // Fractional steps stay exact (no 0.30000000000000004).
    expect(Array.from(niceThresholds(0.1, 0.35, 5))).toEqual([0.1, 0.15, 0.2, 0.25, 0.3, 0.35]);
  });

  it('gives a single value one bin', () => {
    expect(Array.from(niceThresholds(7, 7, 10))).toEqual([7, 8]);
  });

  it('uses explicit thresholds as given, sorted and deduplicated', () => {
    expect(Array.from(histogramThresholds([[1, 2, 3]], [10, 0, 5, 5, Number.NaN]))).toEqual([
      0, 5, 10,
    ]);
  });

  it('shares one set of bins across series', () => {
    const t = histogramThresholds(
      [
        [0, 4],
        [6, 10],
      ],
      5,
    );
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBe(10);
  });

  it('clamps the outer edges to a given domain', () => {
    const t = histogramThresholds([range(100)], 10, [5, 95]);
    expect(t[0]).toBe(5);
    expect(t[t.length - 1]).toBe(95);
  });

  it('is empty without finite values', () => {
    expect(histogramThresholds([[Number.NaN]]).length).toBe(0);
  });
});

describe('histogram: binning', () => {
  it('finds half-open bins, the last one closed', () => {
    const t = [0, 10, 20, 30];
    expect(binIndex(t, 0)).toBe(0);
    expect(binIndex(t, 9.99)).toBe(0);
    expect(binIndex(t, 10)).toBe(1);
    expect(binIndex(t, 30)).toBe(2);
    expect(binIndex(t, -1)).toBe(-1);
    expect(binIndex(t, 30.1)).toBe(-1);
    expect(binIndex(t, Number.NaN)).toBe(-1);
    expect(binIndex([5], 5)).toBe(-1);
  });

  it('counts values per bin and reports values outside', () => {
    const h = computeHistogram([[1, 2, 2, 5, 9, 10, 11, Number.NaN]], { bins: [0, 5, 10] });
    expect(Array.from(h.counts[0]!)).toEqual([3, 3]);
    expect(h.totals).toEqual([6]);
    expect(h.outside).toEqual([1]);
    expect(Array.from(h.values[0]!)).toEqual([3, 3]);
  });

  it('normalises to shares and densities', () => {
    const data = [[1, 2, 3, 12]];
    const pct = computeHistogram(data, { bins: [0, 10, 20], normalize: 'percent' });
    expect(Array.from(pct.values[0]!)).toEqual([0.75, 0.25]);
    // Unequal widths: density divides by the width, so the areas sum to 1.
    const den = computeHistogram(data, { bins: [0, 4, 20], normalize: 'density' });
    const t = den.thresholds;
    const v = den.values[0]!;
    expect(v[0]).toBeCloseTo(0.75 / 4);
    expect(v[1]).toBeCloseTo(0.25 / 16);
    let area = 0;
    for (let b = 0; b < v.length; b++) area += v[b]! * (t[b + 1]! - t[b]!);
    expect(area).toBeCloseTo(1);
  });

  it('keeps every series aligned on the shared bins', () => {
    const h = computeHistogram([range(50), range(50, (i) => i + 50)], { bins: 10 });
    expect(h.counts[0]!.length).toBe(h.thresholds.length - 1);
    expect(h.counts[1]!.length).toBe(h.thresholds.length - 1);
    expect(h.totals).toEqual([50, 50]);
  });

  it('returns no bins for empty data', () => {
    const h = computeHistogram([[]]);
    expect(h.thresholds.length).toBe(0);
    expect(h.counts[0]!.length).toBe(0);
  });

  it('keeps rule-based bins to about 200 at most (long tails)', () => {
    const t = histogramThresholds([[...range(100), 1e6]], 'freedman-diaconis');
    expect(t.length - 1).toBeLessThanOrEqual(201);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(1e6);
  });
});
