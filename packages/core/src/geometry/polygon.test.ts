import { describe, expect, it } from 'vitest';
import { PathBuilder } from './path';
import { drawPolygon } from './shapes';

const path = (xs: number[], ys: number[], closed = true) => {
  const b = new PathBuilder();
  drawPolygon(b, xs, ys, closed);
  return b.toString();
};

describe('drawPolygon', () => {
  it('draws one closed ring', () => {
    expect(path([0, 10, 10], [0, 0, 10])).toMatch(/^M0,0L10,0L10,10Z$/);
  });

  it('starts a new ring after a non-finite point (islands and holes in one mark)', () => {
    const d = path([0, 10, 10, Number.NaN, 20, 30, 30], [0, 0, 10, Number.NaN, 0, 0, 10]);
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d.match(/Z/g)).toHaveLength(2);
    // Open polylines split the same way, without closing.
    const open = path([0, 1, Number.NaN, 2, 3], [0, 1, Number.NaN, 2, 3], false);
    expect(open.match(/M/g)).toHaveLength(2);
    expect(open).not.toContain('Z');
  });
});
