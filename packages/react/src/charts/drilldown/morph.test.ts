import type { ArcMark, LineMark, RectMark, SymbolMark } from '@startupjafari/charts-core';
import { describe, expect, it } from 'vitest';
import {
  area,
  between,
  center,
  contains,
  correspond,
  cut,
  interiorPoint,
  markShapes,
  mix,
  plan,
  resample,
  sceneShapes,
  settle,
  shapeAt,
  spreadAxis,
  type MorphShape,
} from './morph';

const rect = (x: number, y: number, width: number, height: number, index = 0): RectMark => ({
  type: 'rect',
  key: `r${index}`,
  index,
  x,
  y,
  width,
  height,
  fill: 'red',
});

const slice: ArcMark = {
  type: 'arc',
  key: 's',
  index: 0,
  cx: 100,
  cy: 100,
  innerRadius: 50,
  outerRadius: 90,
  startAngle: 0,
  endAngle: Math.PI / 2,
  fill: 'blue',
};

const shape = (m: RectMark | ArcMark) => markShapes(m, 0, 0)[0]!;

describe('morph geometry', () => {
  it('flattens marks into outlines in stage pixels', () => {
    const r = markShapes(rect(10, 20, 30, 40), 5, 7)[0]!;
    expect(Array.from(r.pts)).toEqual([15, 27, 45, 27, 45, 67, 15, 67]);
    expect(r.color).toBe('red');
    expect(area(r.pts)).toBe(1200);

    // A donut slice: a quarter of the ring, its hole not a separate shape.
    const s = shape(slice);
    expect(area(s.pts)).toBeCloseTo((Math.PI * (90 ** 2 - 50 ** 2)) / 4, -2);
    // A full ring drops its hole and keeps the arc for exact cutting.
    const ring = markShapes({ ...slice, endAngle: Math.PI * 2 }, 0, 0);
    expect(ring).toHaveLength(1);
    expect(ring[0]!.mark?.type).toBe('arc');
  });

  it('turns lines into ribbons and symbol batches into one shape per point', () => {
    const line: LineMark = {
      type: 'line',
      key: 'l',
      series: 0,
      xs: Float64Array.from([0, 100]),
      ys: Float64Array.from([50, 50]),
      curve: 'linear',
      stroke: 'green',
      strokeWidth: 4,
    };
    const [ribbon] = markShapes(line, 0, 0);
    expect(ribbon!.color).toBe('green');
    expect(ribbon!.index).toBe(-1);
    expect(area(ribbon!.pts)).toBeCloseTo(400);

    const dots: SymbolMark = {
      type: 'symbol',
      key: 'd',
      xs: Float64Array.from([10, NaN, 30]),
      ys: Float64Array.from([10, 10, 10]),
      size: 6,
      shape: 'circle',
      indices: Uint32Array.from([4, 5, 6]),
      fill: 'black',
    };
    expect(markShapes(dots, 0, 0).map((s) => s.index)).toEqual([4, 6]);
    expect(sceneShapes([rect(0, 0, 0, 10), rect(0, 0, 10, 10)], 0, 0)).toHaveLength(1);
  });

  it('hit-tests outlines and finds a point inside a donut slice', () => {
    // A thin, wide slice: its box centre lies in the hole; the interior point does not.
    const s = shape({ ...slice, innerRadius: 70, startAngle: -Math.PI / 3, endAngle: Math.PI / 3 });
    const c = center(s.pts);
    expect(contains(s.pts, c.x, c.y)).toBe(false);
    const p = interiorPoint(s.pts);
    expect(contains(s.pts, p.x, p.y)).toBe(true);
    const a = shape(rect(0, 0, 10, 10, 1));
    const b = shape(rect(5, 5, 10, 10, 2));
    expect(shapeAt([a, b], 7, 7)).toBe(b);
    expect(shapeAt([a, b], 2, 2)).toBe(a);
    expect(shapeAt([a, b], 50, 50)).toBeNull();
  });

  it('cuts slices into slices and bars into bars, sized by weight', () => {
    const pieces = cut(shape(slice), [1, 3], 'x');
    expect(pieces).toHaveLength(2);
    const total = area(shape(slice).pts);
    expect(area(pieces[0]!) / total).toBeCloseTo(0.25, 1);
    expect(area(pieces[1]!) / total).toBeCloseTo(0.75, 1);

    const bars = cut(shape(rect(0, 0, 100, 40)), [1, 1, 2], 'x');
    expect(bars.map((p) => Array.from(p).slice(0, 2))).toEqual([
      [0, 0],
      [25, 0],
      [50, 0],
    ]);
    const bands = cut(shape(rect(0, 0, 100, 40)), [1, 1], 'y');
    expect(Array.from(bands[1]!).slice(0, 2)).toEqual([0, 20]);
    // A zero weight still gets a sliver, so every target has a piece.
    expect(area(cut(shape(rect(0, 0, 100, 40)), [0, 1], 'x')[0]!)).toBeGreaterThan(0);
  });

  it('matches outlines point for point, corners to corners', () => {
    const tall = shape(rect(0, 0, 10, 100)).pts;
    const wide = shape(rect(200, 0, 100, 10)).pts;
    const [a, b] = correspond(tall, wide);
    expect(a.length).toBe(b.length);
    expect((a.length / 2) % 4).toBe(0);
    // Halfway, a bar between a tall and a wide one is still a rectangle.
    const mid = between(a, b, 0.5)
      .slice(1, -1)
      .split('L')
      .map((p) => p.split(' ').map(Number) as [number, number]);
    // Every point lies on the edges of the 55 × 55 box between the two bars.
    for (const [x, y] of mid) {
      expect(x >= 100 && x <= 155 && y >= 0 && y <= 55).toBe(true);
      expect(x === 100 || x === 155 || y === 0 || y === 55).toBe(true);
    }
    expect(resample(tall, 8).length).toBe(16);
  });

  it('plans one piece per target, in order, and reverses it going up', () => {
    const source = shape(rect(0, 0, 90, 30));
    const targets: MorphShape[] = [2, 0, 1].map((i) => ({
      ...shape(rect(i * 100, 50, 20, 20 * (i + 1), i)),
      color: `c${i}`,
    }));
    expect(spreadAxis(targets)).toBe('x');
    const down = plan(source, targets);
    expect(down.map((p) => p.toColor)).toEqual(['c0', 'c1', 'c2']);
    expect(down.map((p) => p.delay)).toEqual([0, 0.5, 1]);
    // Pieces leave from left to right, larger targets take larger pieces.
    const widths = down.map((p) => {
      const xs = Array.from(p.from).filter((_, i) => i % 2 === 0);
      return Math.max(...xs) - Math.min(...xs);
    });
    expect(widths[0]!).toBeLessThan(widths[2]!);
    const up = plan(source, targets, true);
    expect(up.map((p) => p.fromColor)).toEqual(['c0', 'c1', 'c2']);
    expect(up[0]!.to).toEqual(down[0]!.from);
    expect(plan(source, [])).toEqual([]);
  });

  it('eases with a settle and mixes any CSS colours', () => {
    expect(settle(0)).toBe(0);
    expect(settle(1)).toBe(1);
    expect(Math.max(...[0.6, 0.7, 0.8, 0.9].map((t) => settle(t)))).toBeGreaterThan(1);
    expect(settle(0.9, 0)).toBeLessThan(1);
    expect(mix('red', 'blue', 0.25, true)).toBe('color-mix(in oklab, red 75%, blue)');
    expect(mix('red', 'blue', 0.25, false)).toBe('red');
    expect(mix('red', 'red', 0.5, true)).toBe('red');
    expect(mix('var(--a)', 'blue', 1, true)).toBe('blue');
  });
});
