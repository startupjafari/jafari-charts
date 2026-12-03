import { describe, expect, it } from 'vitest';
import { TAU } from '../layout/polar';
import type { ArcMark } from '../scene/marks';
import { buildSunburstModel, SUNBURST_CENTER, type SunburstArc } from './sunburst';

const tree = {
  name: 'Shop',
  children: [
    {
      name: 'Electronics',
      children: [
        {
          name: 'Phones',
          children: [
            { name: 'Smart', value: 480 },
            { name: 'Basic', value: 120 },
          ],
        },
        { name: 'Laptops', value: 300 },
        { name: 'Audio', value: 100 },
      ],
    },
    {
      name: 'Grocery',
      children: [
        { name: 'Fruit', value: 200 },
        { name: 'Bakery', value: 150 },
        { name: 'Dairy', value: 50 },
      ],
    },
    { name: 'Books', value: 100 },
    { name: 'Garden', value: 0 },
    { name: 'Broken', value: -3 },
  ],
};
const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
const base = { width: 400, height: 400, data: tree, colors };
const byName = (arcs: SunburstArc[], name: string) =>
  arcs.find((a) => a.name === name) as SunburstArc;
const sweep = (a: SunburstArc) => a.endAngle - a.startAngle;

describe('buildSunburstModel', () => {
  it('gives every node an angle proportional to its value, nested in its parent', () => {
    const m = buildSunburstModel(base);
    expect(m.total).toBe(1500);
    // Zero and negative values get no arc.
    expect(m.arcs.map((a) => a.name)).not.toContain('Garden');
    expect(m.arcs.map((a) => a.name)).not.toContain('Broken');
    const ring1 = m.arcs.filter((a) => a.ring === 1);
    expect(ring1.map((a) => a.name)).toEqual(['Electronics', 'Grocery', 'Books']);
    expect(ring1.reduce((s, a) => s + sweep(a), 0)).toBeCloseTo(TAU, 9);
    expect(sweep(byName(m.arcs, 'Electronics'))).toBeCloseTo((1000 / 1500) * TAU, 9);
    for (const a of m.arcs) {
      const p = m.arcs[a.parent];
      if (!p) continue;
      expect(a.startAngle).toBeGreaterThanOrEqual(p.startAngle - 1e-9);
      expect(a.endAngle).toBeLessThanOrEqual(p.endAngle + 1e-9);
      expect(a.innerRadius).toBeGreaterThanOrEqual(p.outerRadius);
      expect(a.ring).toBe(p.ring + 1);
    }
    // Children cover their parent exactly.
    const phones = byName(m.arcs, 'Phones');
    const kids = phones.children.map((i) => m.arcs[i] as SunburstArc);
    expect(kids.reduce((s, k) => s + sweep(k), 0)).toBeCloseTo(sweep(phones), 9);
    // Largest first among siblings; deeper rings are lighter.
    expect(byName(m.arcs, 'Smart').startAngle).toBeLessThan(byName(m.arcs, 'Basic').startAngle);
    expect(byName(m.arcs, 'Smart').opacity).toBeLessThan(byName(m.arcs, 'Phones').opacity);
    expect(m.marks).toHaveLength(m.arcs.length);
    expect(m.marks.every((mk) => mk.type === 'arc')).toBe(true);
  });

  it('fills the plot with a centre hole and equal rings', () => {
    const m = buildSunburstModel({ ...base, hole: 0.25, gap: 0 });
    expect(m.radius).toBeCloseTo(194, 6);
    expect(m.hole).toBeCloseTo(194 * 0.25, 6);
    const rings = [1, 2, 3].map((r) => m.arcs.find((a) => a.ring === r) as SunburstArc);
    const widths = rings.map((a) => a.outerRadius - a.innerRadius);
    expect(widths[0]).toBeCloseTo(widths[1] as number, 6);
    expect(widths[1]).toBeCloseTo(widths[2] as number, 6);
    expect((rings[2] as SunburstArc).outerRadius).toBeCloseTo(m.radius, 6);
  });

  it('zooms into a focused node: it becomes the centre and its children the first ring', () => {
    const m = buildSunburstModel({ ...base, focus: 'Electronics', top: 30 });
    expect(m.focus).toMatchObject({ key: 'Electronics', name: 'Electronics', value: 1000 });
    expect(m.arcs.filter((a) => a.ring === 1).map((a) => a.name)).toEqual([
      'Phones',
      'Laptops',
      'Audio',
    ]);
    expect(byName(m.arcs, 'Phones').key).toBe('Electronics/Phones');
    expect(m.plot.y).toBe(30);
    // A leaf or unknown key falls back to the whole tree.
    expect(buildSunburstModel({ ...base, focus: 'Books' }).focus.key).toBeNull();
    expect(buildSunburstModel({ ...base, focus: 'Nope' }).focus.key).toBeNull();
  });

  it('limits the rings and hides categories', () => {
    const m = buildSunburstModel({ ...base, depth: 1 });
    expect(new Set(m.arcs.map((a) => a.ring))).toEqual(new Set([1]));
    expect(byName(m.arcs, 'Electronics').expandable).toBe(true);
    const h = buildSunburstModel({ ...base, hidden: new Set(['Electronics']) });
    expect(h.total).toBe(500);
    expect(h.arcs.some((a) => a.branch === 0)).toBe(false);
    expect(h.branches[0]?.hidden).toBe(true);
  });

  it('hit tests arcs by ring and angle, and the centre hole', () => {
    const m = buildSunburstModel(base);
    expect(m.hitTest(m.cx, m.cy)).toBe(SUNBURST_CENTER);
    expect(m.hitTest(0, 0)).toBe(-1);
    for (const [i, a] of m.arcs.entries()) {
      if (sweep(a) < 0.05) continue;
      const mid = (a.startAngle + a.endAngle) / 2;
      const r = (a.innerRadius + a.outerRadius) / 2;
      expect(m.hitTest(m.cx + r * Math.sin(mid), m.cy - r * Math.cos(mid))).toBe(i);
    }
  });

  it('emphasises the path from the centre and navigates rings', () => {
    const m = buildSunburstModel(base);
    const smart = m.arcs.findIndex((a) => a.name === 'Smart');
    const path = m.activeMarks(smart) as ArcMark[];
    expect(path.map((p) => p.key)).toEqual([
      'active|Electronics',
      'active|Electronics/Phones',
      'active|Electronics/Phones/Smart',
    ]);
    const phones = m.arcs.findIndex((a) => a.name === 'Phones');
    expect(m.neighbor(smart, 'parent')).toBe(phones);
    expect(m.neighbor(phones, 'child')).toBe(smart);
    const laptops = m.arcs.findIndex((a) => a.name === 'Laptops');
    expect(m.neighbor(phones, 'next')).toBe(laptops);
    expect(m.neighbor(laptops, 'prev')).toBe(phones);
    const electronics = m.arcs.findIndex((a) => a.name === 'Electronics');
    expect(m.neighbor(electronics, 'parent')).toBe(electronics);
  });

  it('labels arcs along the radius and never upside down', () => {
    const m = buildSunburstModel({ ...base, width: 600, height: 600 });
    expect(m.labels.length).toBeGreaterThan(3);
    for (const l of m.labels) {
      const r = (((l.rotate ?? 0) % 360) + 360) % 360;
      expect(r <= 90 + 1e-6 || r >= 270 - 1e-6).toBe(true);
    }
    expect(buildSunburstModel({ ...base, labels: false }).labels).toHaveLength(0);
  });

  it('is empty without positive values', () => {
    const m = buildSunburstModel({
      ...base,
      data: { name: 'x', children: [{ name: 'a', value: 0 }] },
    });
    expect(m.arcs).toHaveLength(0);
    expect(m.marks).toHaveLength(0);
    expect(m.hitTest(200, 200)).toBe(-1);
  });
});
