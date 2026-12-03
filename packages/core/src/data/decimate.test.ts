import { describe, expect, it } from 'vitest';
import { numericColumn, readColumns, timeColumn } from './columns';
import { decimate, decimationWidth, minMaxGrid, minMaxGridReusing } from './downsample';
import { stack } from './stack';
import { extendExtent, isAppendOnly, markAppendOnly } from './summary';

const rng =
  (seed = 1) =>
  () =>
    (seed = (seed * 16807) % 2147483647) / 2147483647;

function walk(n: number, seed = 1): { xs: Float64Array; ys: Float64Array } {
  const r = rng(seed);
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  let y = 0;
  for (let i = 0; i < n; i++) {
    xs[i] = i * 10;
    ys[i] = y += r() - 0.5;
  }
  return { xs, ys };
}

const ascendingUnique = (idx: Uint32Array) => {
  for (let i = 1; i < idx.length; i++) if (!(idx[i]! > idx[i - 1]!)) return false;
  return true;
};

function extremes(ys: Float64Array, from: number, to: number) {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = from; i <= to; i++) {
    const v = ys[i]!;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
}

describe('minMaxGrid', () => {
  const { xs, ys } = walk(100_000);

  it('keeps the first, lowest, highest and last point of every bucket', () => {
    const width = 1000; // 100 points per bucket
    const idx = minMaxGrid(xs, ys, 0, xs.length - 1, width);
    expect(ascendingUnique(idx)).toBe(true);
    expect(idx[0]).toBe(0);
    expect(idx[idx.length - 1]).toBe(xs.length - 1);
    expect(idx.length).toBeLessThanOrEqual(4 * 1000);
    const kept = new Set(idx);
    for (let b = 0; b < 1000; b++) {
      const from = b * 100;
      const to = from + 99;
      const [lo, hi] = extremes(ys, from, to);
      const inBucket = [...kept].filter((i) => i >= from && i <= to);
      expect(inBucket).toContain(from);
      expect(inBucket).toContain(to);
      expect(inBucket.some((i) => ys[i] === lo)).toBe(true);
      expect(inBucket.some((i) => ys[i] === hi)).toBe(true);
    }
  });

  it('never loses a one-point spike', () => {
    const spiky = new Float64Array(ys);
    spiky[54_321] = 1e6;
    spiky[12_345] = -1e6;
    const idx = Array.from(minMaxGrid(xs, spiky, 0, xs.length - 1, 5000));
    expect(idx).toContain(54_321);
    expect(idx).toContain(12_345);
  });

  it('keeps gaps (NaN) as gaps and isolated points as points', () => {
    const n = 1000;
    const gx = Float64Array.from({ length: n }, (_, i) => i);
    const gy = Float64Array.from({ length: n }, (_, i) => (i < 10 ? Number.NaN : i % 13));
    for (let i = 400; i < 410; i++) gy[i] = Number.NaN;
    gy[500] = Number.NaN;
    gy[502] = Number.NaN; // 501 is an isolated point
    const idx = Array.from(minMaxGrid(gx, gy, 0, n - 1, 100));
    // No gap marker before the first defined value; one at each gap after a defined value.
    expect(idx[0]).toBe(10);
    expect(idx).toContain(400);
    expect(idx).not.toContain(401);
    expect(idx).toContain(500);
    expect(idx).toContain(501);
    expect(idx).toContain(502);
    // The points on both sides of every gap are kept, so lines stop and resume exactly.
    for (const edge of [399, 410, 499, 503]) expect(idx).toContain(edge);
    // A gap marker always separates two runs: no NaN is kept next to another NaN.
    for (let k = 1; k < idx.length; k++)
      expect(Number.isNaN(gy[idx[k]!]!) && Number.isNaN(gy[idx[k - 1]!]!)).toBe(false);
  });

  it('keeps its buckets while a window pans (grid aligned to the width)', () => {
    const width = decimationWidth(40_000, 100);
    const a = minMaxGrid(xs, ys, 10_000, 14_000, width);
    const b = minMaxGrid(xs, ys, 10_500, 14_500, width);
    // Points of whole buckets inside both windows are picked identically.
    const lo = Math.ceil((10_500 * 10) / width) * width;
    const hi = Math.floor((14_000 * 10) / width) * width;
    const inside = (idx: Uint32Array) => Array.from(idx).filter((i) => xs[i]! >= lo && xs[i]! < hi);
    expect(inside(a).length).toBeGreaterThan(10);
    expect(inside(a)).toEqual(inside(b));
  });
});

describe('decimationWidth', () => {
  it('steps by 2^(1/4) and never exceeds the requested width', () => {
    for (const span of [1, 7, 1234.5, 3.6e6, 1.7e12]) {
      const w = decimationWidth(span, 500);
      expect(w).toBeLessThanOrEqual(span / 500);
      expect(w).toBeGreaterThan(span / 500 / 2 ** 0.25 - 1e-12);
      expect(Math.log2(w) * 4).toBeCloseTo(Math.round(Math.log2(w) * 4), 9);
    }
    expect(decimationWidth(0, 10)).toBeNaN();
    expect(decimationWidth(Number.NaN, 10)).toBeNaN();
  });
});

describe('decimate', () => {
  const { xs, ys } = walk(200_000, 3);

  it('returns every position of a window that fits the threshold', () => {
    expect(Array.from(decimate(xs, ys, 5, 9, { threshold: 100 }))).toEqual([5, 6, 7, 8, 9]);
    expect(decimate(xs, ys, 9, 5, { threshold: 100 })).toHaveLength(0);
  });

  it('min-max: keeps the extremes of the window at about the threshold', () => {
    const idx = decimate(xs, ys, 1000, 150_000, { threshold: 2000, method: 'minmax' });
    expect(ascendingUnique(idx)).toBe(true);
    expect(idx.length).toBeLessThanOrEqual(2000 * 1.2 + 4);
    expect(idx[0]).toBe(1000);
    expect(idx[idx.length - 1]).toBe(150_000);
    const values = Array.from(idx, (i) => ys[i]!);
    const [lo, hi] = extremes(ys, 1000, 150_000);
    expect(Math.min(...values)).toBe(lo);
    expect(Math.max(...values)).toBe(hi);
  });

  it('lttb: plain LTTB up to 4 × threshold, MinMaxLTTB beyond, spikes kept', () => {
    const spiky = new Float64Array(ys);
    spiky[100_001] = 1e4;
    const small = decimate(xs, spiky, 99_000, 101_000, { threshold: 1000 });
    expect(small.length).toBeLessThanOrEqual(1000);
    expect(Array.from(small)).toContain(100_001);
    const large = decimate(xs, spiky, 0, xs.length - 1, { threshold: 1000 });
    expect(ascendingUnique(large)).toBe(true);
    expect(large.length).toBeLessThanOrEqual(1000);
    expect(large.length).toBeGreaterThan(900);
    expect(large[0]).toBe(0);
    expect(large[large.length - 1]).toBe(xs.length - 1);
    expect(Array.from(large)).toContain(100_001);
  });

  it('keeps gaps through both passes', () => {
    const gappy = new Float64Array(ys);
    for (let i = 80_000; i < 80_050; i++) gappy[i] = Number.NaN;
    for (const method of ['lttb', 'minmax'] as const) {
      const idx = decimate(xs, gappy, 0, xs.length - 1, { threshold: 800, method });
      const kept = Array.from(idx);
      expect(kept.some((i) => Number.isNaN(gappy[i]!))).toBe(true);
      expect(kept).toContain(79_999);
      expect(kept).toContain(80_050);
    }
  });

  it('works on plain arrays and an empty x span', () => {
    const flatX = Array.from({ length: 5000 }, () => 3);
    const y = Array.from({ length: 5000 }, (_, i) => Math.sin(i));
    expect(decimate(flatX, y, 0, 4999, { threshold: 100 }).length).toBeLessThanOrEqual(100);
    expect(
      decimate(flatX, y, 0, 4999, { threshold: 100, method: 'minmax' }).length,
    ).toBeLessThanOrEqual(100);
  });
});

describe('readColumns', () => {
  const rows = [
    { t: '2025-03-01', a: 1, b: '2', c: null, d: Infinity, e: new Date(5), f: 7 },
    { t: 1_700_000_000_000, a: Number.NaN, b: ' 3 ', c: 4, d: -1, e: '', f: 8 },
    null,
    { t: new Date(10), a: 5n, b: 'x', c: 6, d: 0, e: 9, f: 9 },
  ] as unknown as Record<string, unknown>[];

  it('matches numericColumn and timeColumn, several columns in one pass', () => {
    const keys = ['a', 'b', 'c', 'd', 'e', 'f'];
    const outs = keys.map(() => new Float64Array(rows.length));
    const t = new Float64Array(rows.length);
    readColumns(
      rows,
      [
        { accessor: 't', kind: 'time', out: t },
        ...keys.map((k, i) => ({ accessor: k, kind: 'number' as const, out: outs[i]! })),
      ],
      0,
      rows.length,
      0,
    );
    const safe = rows.map((r) => r ?? {});
    expect(Array.from(t)).toEqual(Array.from(timeColumn(safe, 't')));
    keys.forEach((k, i) => {
      expect(Array.from(outs[i]!)).toEqual(Array.from(numericColumn(safe, k)));
    });
  });

  it('reads a row range into an offset, through accessor functions too', () => {
    const out = new Float64Array(6).fill(-1);
    readColumns(
      [{ v: 1 }, { v: 2 }, { v: 3 }],
      [{ accessor: (d: { v: number }, i: number) => d.v * 10 + i, kind: 'number', out }],
      1,
      3,
      4,
    );
    expect(Array.from(out)).toEqual([-1, -1, -1, -1, 21, 32]);
  });
});

describe('stack (series by series)', () => {
  it('handles series of different lengths and the expand offset', () => {
    const { y0, y1 } = stack(
      [
        [1, -2, 3],
        [4, 5],
      ],
      'expand',
    );
    const close = (a: Float64Array, b: number[]) =>
      b.forEach((v, i) => expect(a[i]).toBeCloseTo(v, 12));
    close(y1[0]!, [0.2, 0, 1]);
    close(y0[0]!, [0, -2 / 7, 0]);
    close(y1[1]!, [1, 5 / 7, 1]);
    close(y0[1]!, [0.2, 0, 1]);
  });
});

describe('append-only columns', () => {
  /** x and y in buffers with spare room, both marked append-only, NaN gaps included. */
  function columns(n: number, capacity: number, seed = 5) {
    const r = rng(seed);
    const xb = new Float64Array(capacity);
    const yb = new Float64Array(capacity);
    let y = 0;
    for (let i = 0; i < n; i++) {
      xb[i] = i * 3 + (i % 7 === 0 ? 1 : 0);
      yb[i] = r() < 0.002 ? Number.NaN : (y += r() - 0.5);
    }
    markAppendOnly(xb.buffer);
    markAppendOnly(yb.buffer);
    return { xb, yb };
  }

  it('extendExtent matches a full scan on views at any offset', () => {
    const { yb } = columns(50_000, 60_000);
    const r = rng(9);
    for (let k = 0; k < 40; k++) {
      const start = Math.floor(r() * 20_000);
      const view = yb.subarray(start, start + 25_000);
      const from = Math.floor(r() * 5000);
      const to = from + Math.floor(r() * 19_000);
      const fast: [number, number] = [Infinity, -Infinity];
      extendExtent(view, from, to, fast);
      const slow: [number, number] = [Infinity, -Infinity];
      for (let p = from; p <= to; p++) {
        const v = view[p]!;
        if (v < slow[0]) slow[0] = v;
        if (v > slow[1]) slow[1] = v;
      }
      expect(fast).toEqual(slow);
    }
    expect(isAppendOnly(yb)).toBe(true);
    expect(isAppendOnly(new Float64Array(4))).toBe(false);
  });

  it('minMaxGridReusing equals a fresh pass while windows pan, grow and slide', () => {
    const { xb, yb } = columns(80_000, 120_000);
    const width = 40;
    const r = rng(11);
    let start = 0;
    let end = 60_000;
    let from = 1000;
    let to = 40_000;
    for (let k = 0; k < 60; k++) {
      const xs = xb.subarray(start, end);
      const ys = yb.subarray(start, end);
      const reused = minMaxGridReusing(xs, ys, from, Math.min(to, xs.length - 1), width);
      const fresh = minMaxGrid(xs, ys, from, Math.min(to, xs.length - 1), width);
      expect(Array.from(reused)).toEqual(Array.from(fresh));
      // Next step: pan, append, drop from the start, or zoom.
      const step = Math.floor(r() * 4);
      if (step === 0) {
        const d = Math.floor((r() - 0.5) * 3000);
        from = Math.max(0, from + d);
        to = Math.max(from + 10, to + d);
      } else if (step === 1) end = Math.min(80_000, end + Math.floor(r() * 500));
      else if (step === 2) {
        const d = Math.floor(r() * 300);
        start += d;
        from = Math.max(0, from - d);
        to = Math.max(from + 10, to - d);
      } else to = from + Math.floor(r() * 30_000) + 10;
    }
  });
});
