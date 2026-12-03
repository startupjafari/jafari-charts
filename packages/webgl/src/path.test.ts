import { drawMark } from '@startupjafari/charts-core';
import { describe, expect, it } from 'vitest';
import { Arena, Bounds, symbolTemplate, writeFans, writeSegments } from './geometry';
import { FlattenSink } from './path';
import { toRGBA } from './color';

const points = (s: FlattenSink, i: number) => {
  const [start, n] = s.range(i);
  return Array.from(s.points.subarray(start * 2, (start + n) * 2));
};

describe('FlattenSink', () => {
  it('keeps straight segments and splits subpaths at moveTo', () => {
    const s = new FlattenSink();
    s.reset(0.25);
    s.moveTo(0, 0);
    s.lineTo(10, 0);
    s.moveTo(0, 5);
    s.lineTo(5, 5);
    s.closePath();
    expect(s.count).toBe(2);
    expect(points(s, 0)).toEqual([0, 0, 10, 0]);
    expect(s.closed).toEqual([false, true]);
  });

  it('starts a new subpath at the closed subpath start (canvas semantics)', () => {
    const s = new FlattenSink();
    s.reset(0.25);
    s.moveTo(1, 1);
    s.lineTo(5, 1);
    s.closePath();
    s.lineTo(1, 9);
    expect(s.count).toBe(2);
    expect(points(s, 1)).toEqual([1, 1, 1, 9]);
  });

  it('flattens arcs within the tolerance, including full counter-clockwise circles', () => {
    const s = new FlattenSink();
    s.reset(0.1);
    s.moveTo(10, 0);
    s.arc(0, 0, 10, 0, Math.PI * 2);
    const [, n] = s.range(0);
    // Every flattened point lies on the circle; chords stay within the tolerance.
    const p = points(s, 0);
    for (let i = 0; i < p.length; i += 2)
      expect(Math.hypot(p[i] as number, p[i + 1] as number)).toBeCloseTo(10, 6);
    const step = (2 * Math.PI) / (n - 2);
    expect(10 * (1 - Math.cos(step / 2))).toBeLessThanOrEqual(0.1 + 1e-9);
    const ccw = new FlattenSink();
    ccw.reset(0.1);
    ccw.arc(0, 0, 5, Math.PI * 2, 0, true);
    const q = points(ccw, 0);
    expect(q.at(-2)).toBeCloseTo(5);
    expect(q.length / 2).toBeGreaterThan(8);
  });

  it('flattens cubic curves through their end points', () => {
    const s = new FlattenSink();
    s.reset(0.25);
    s.moveTo(0, 0);
    s.bezierCurveTo(0, 100, 100, 100, 100, 0);
    const p = points(s, 0);
    expect(p.length / 2).toBeGreaterThan(8);
    expect(p.slice(-2)).toEqual([100, 0]);
  });

  it('turns any mark into fans or stroke segments', () => {
    const s = new FlattenSink();
    s.reset(0.25);
    drawMark(s, { type: 'rect', key: 'r', x: 0, y: 0, width: 10, height: 10 });
    const fans = new Arena();
    const b = new Bounds();
    expect(writeFans(s, fans, b)).toBe(6); // 4 corners (+ closing point) → 2 triangles
    expect([b.x0, b.y0, b.x1, b.y1]).toEqual([0, 0, 10, 10]);
    const segs = new Arena();
    // A closed square: 4 edges (the closing edge included).
    s.reset(0.25);
    drawMark(s, {
      type: 'polygon',
      key: 'p',
      xs: Float64Array.from([0, 10, 10, 0]),
      ys: Float64Array.from([0, 0, 10, 10]),
      closed: true,
    });
    expect(writeSegments(s, segs, new Bounds(), 1, null)).toBe(4);
  });

  it('builds unit-size symbol templates, finer for larger symbols', () => {
    const small = symbolTemplate('circle', 4, 0.25);
    const large = symbolTemplate('circle', 200, 0.25);
    expect(large.length).toBeGreaterThan(small.length);
    for (let i = 0; i < large.length; i += 2)
      expect(Math.hypot(large[i] as number, large[i + 1] as number)).toBeLessThanOrEqual(
        0.5 + 1e-6,
      );
    expect(symbolTemplate('square', 4, 0.25)).toBe(symbolTemplate('square', 400, 0.25));
  });
});

describe('toRGBA', () => {
  it('parses CSS colours to straight RGBA', () => {
    expect(toRGBA('#ff0000')).toEqual([1, 0, 0, 1]);
    expect(toRGBA('rgba(0, 0, 255, 0.5)')).toEqual([0, 0, 1, 0.5]);
  });
});
