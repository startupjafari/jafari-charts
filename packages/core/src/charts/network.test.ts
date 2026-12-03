import { describe, expect, it } from 'vitest';
import { BARNES_HUT_MIN, forceLayout, seededRandom } from '../algorithms/force';
import type { SymbolMark } from '../scene/marks';
import { buildNetworkModel } from './network';

/** Two dense clusters joined by one link. */
function clusters(size: number) {
  const links: { source: number; target: number }[] = [];
  for (let c = 0; c < 2; c++)
    for (let i = 0; i < size; i++)
      for (let j = i + 1; j < size; j++)
        if ((i + j) % 3 !== 0) links.push({ source: c * size + i, target: c * size + j });
  links.push({ source: 0, target: size });
  return links;
}
const dist = (r: { x: Float64Array; y: Float64Array }, a: number, b: number) =>
  Math.hypot((r.x[a] as number) - (r.x[b] as number), (r.y[a] as number) - (r.y[b] as number));

describe('forceLayout', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const links = clusters(8);
    const a = forceLayout(16, links, { seed: 3 });
    const b = forceLayout(16, links, { seed: 3 });
    const c = forceLayout(16, links, { seed: 4 });
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(Array.from(a.x)).not.toEqual(Array.from(c.x));
    expect([...a.x, ...a.y].every(Number.isFinite)).toBe(true);
    expect(seededRandom(1)()).toBe(seededRandom(1)());
  });

  it('pulls linked nodes together and pushes clusters apart', () => {
    const r = forceLayout(16, clusters(8), { seed: 1 });
    let inside = 0;
    let across = 0;
    for (let i = 1; i < 8; i++) {
      inside += dist(r, 0, i) + dist(r, 8, 8 + i);
      across += dist(r, 1, 8 + i);
    }
    expect(inside / 14).toBeLessThan(across / 7);
    // Linked pairs settle near the rest length.
    const d = dist(r, 1, 2);
    expect(d).toBeGreaterThan(10);
    expect(d).toBeLessThan(90);
  });

  it('keeps pinned nodes in place and starts from given positions', () => {
    const fx = new Float64Array(16).fill(Number.NaN);
    const fy = new Float64Array(16).fill(Number.NaN);
    fx[5] = 200;
    fy[5] = -50;
    const r = forceLayout(16, clusters(8), { fx, fy });
    expect(r.x[5]).toBe(200);
    expect(r.y[5]).toBe(-50);
    const start = forceLayout(16, clusters(8));
    const settle = forceLayout(16, clusters(8), {
      x: start.x,
      y: start.y,
      alpha: 0.05,
      iterations: 20,
    });
    // A short, cool run from a settled layout barely moves it.
    let moved = 0;
    for (let i = 0; i < 16; i++)
      moved += Math.hypot(
        (settle.x[i] as number) - (start.x[i] as number),
        (settle.y[i] as number) - (start.y[i] as number),
      );
    expect(moved / 16).toBeLessThan(5);
  });

  it('separates nodes by their radii', () => {
    const radii = new Float64Array(30).fill(12);
    const r = forceLayout(30, [], { radii, charge: 1 });
    let min = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 30; i++)
      for (let j = i + 1; j < 30; j++) min = Math.min(min, dist(r, i, j));
    expect(min).toBeGreaterThan(18);
  });

  it('switches to Barnes–Hut for large graphs within the iteration budget', () => {
    const n = 2000;
    const links: { source: number; target: number }[] = [];
    const rand = seededRandom(9);
    for (let i = 1; i < n; i++) links.push({ source: i, target: Math.floor(rand() * i) });
    expect(n).toBeGreaterThan(BARNES_HUT_MIN);
    const t0 = performance.now();
    const r = forceLayout(n, links, { iterations: 120 });
    const ms = performance.now() - t0;
    expect([...r.x, ...r.y].every(Number.isFinite)).toBe(true);
    // Generous bound: the layout must stay interactive-scale, not quadratic.
    expect(ms).toBeLessThan(8000);
    // Linked nodes end closer than random pairs on average.
    let linked = 0;
    for (const l of links.slice(0, 300)) linked += dist(r, l.source, l.target);
    let random = 0;
    for (let k = 0; k < 300; k++) random += dist(r, Math.floor(rand() * n), Math.floor(rand() * n));
    expect(linked).toBeLessThan(random);
  });
});

describe('buildNetworkModel', () => {
  const names = ['a', 'b', 'c', 'd'];
  const spec = {
    width: 400,
    height: 300,
    x: [-50, 50, 0, 0],
    y: [0, 0, -40, 40],
    extent: [-50, -40, 50, 40] as const,
    names,
    groups: [0, 0, 1, 1],
    colors: ['#3B82F6', '#10B981'],
    radii: [6, 6, 6, 6],
    links: [
      { source: 0, target: 1 },
      { source: 1, target: 2 },
      { source: 2, target: 3 },
    ],
  };

  it('fits the layout box into the plot and maps both ways', () => {
    const m = buildNetworkModel(spec);
    for (const d of m.nodes) {
      expect(d.x).toBeGreaterThanOrEqual(16);
      expect(d.x).toBeLessThanOrEqual(384);
      expect(d.y).toBeGreaterThanOrEqual(16);
      expect(d.y).toBeLessThanOrEqual(284);
    }
    const p = m.toScreen(10, 20);
    const back = m.toLayout(p.x, p.y);
    expect(back.x).toBeCloseTo(10, 9);
    expect(back.y).toBeCloseTo(20, 9);
    // Rules for links (batched), one symbol batch per group.
    expect(m.marks.filter((x) => x.type === 'rule')).toHaveLength(3);
    const groups = m.marks.filter((x) => x.type === 'symbol') as SymbolMark[];
    expect(groups.map((g) => g.key)).toEqual(['nodes|0', 'nodes|1']);
    expect(m.labels).toHaveLength(4);
    expect(m.nodes[1]?.degree).toBe(2);
  });

  it('zooms through the view window and hides groups', () => {
    const full = buildNetworkModel(spec);
    const zoomed = buildNetworkModel({ ...spec, view: { x: [100, 300], y: [75, 225] } });
    const a = full.nodes[2]!;
    const b = zoomed.nodes[2]!;
    expect(b.x - 200).toBeCloseTo((a.x - 200) * 2, 6);
    const hidden = buildNetworkModel({ ...spec, hidden: new Set([1]) });
    expect(hidden.nodes.filter((d) => d.visible)).toHaveLength(2);
    expect(hidden.links).toHaveLength(1);
  });

  it('hit tests nodes, then links, and emphasises neighbours', () => {
    const m = buildNetworkModel(spec);
    const c = m.nodes[2]!;
    expect(m.hitTest(c.x + 3, c.y)).toBe(2);
    expect(m.hitNode(c.x + 3, c.y)).toBe(2);
    // A quarter along link 0 (a–b); its middle is crossed by the c–d link.
    const a = m.nodes[0]!;
    const b = m.nodes[1]!;
    expect(m.hitTest(a.x + (b.x - a.x) / 4, a.y + 1)).toBe(4);
    expect(m.anchor(4).x).toBeCloseTo((a.x + b.x) / 2, 9);
    const active = m.activeMarks(1);
    expect(active.filter((x) => x.type === 'rule')).toHaveLength(2);
    expect(active.filter((x) => x.type === 'symbol')).toHaveLength(3);
    expect(m.neighbor(0, 'right')).toBe(1);
    expect(m.neighbor(1, 'right')).toBe(-1);
  });
});
