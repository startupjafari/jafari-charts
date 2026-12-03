import { describe, expect, it } from 'vitest';
import { tidyTree } from '../algorithms/tidy-tree';
import type { HierarchyInput } from '../algorithms/treemap';
import type { LineMark, SymbolMark } from '../scene/marks';
import { buildTreeModel, type TreeNode } from './tree';

/** Checks the tidy-tree invariants on an index tree. */
function checkTidy(children: number[][], x: Float64Array) {
  const depth = new Map<number, number>([[0, 0]]);
  const parent = new Map<number, number>();
  const order: number[] = [0];
  for (let k = 0; k < order.length; k++) {
    const v = order[k]!;
    for (const c of children[v] ?? []) {
      depth.set(c, depth.get(v)! + 1);
      parent.set(c, v);
      order.push(c);
    }
  }
  // Parents centred over their first and last child.
  for (const v of order) {
    const kids = children[v] ?? [];
    if (kids.length) expect(x[v]).toBeCloseTo((x[kids[0]!]! + x[kids.at(-1)!]!) / 2, 9);
  }
  // Left-to-right order and separation on every level (1 siblings, 2 cousins).
  const levels = new Map<number, number[]>();
  for (const v of order) {
    const d = depth.get(v)!;
    levels.set(d, [...(levels.get(d) ?? []), v]);
  }
  for (const level of levels.values())
    for (let k = 1; k < level.length; k++) {
      const a = level[k - 1]!;
      const b = level[k]!;
      const sep = parent.get(a) === parent.get(b) ? 1 : 2;
      expect(x[b]! - x[a]!).toBeGreaterThanOrEqual(sep - 1e-9);
    }
}

describe('tidyTree (Buchheim)', () => {
  it('centres parents and separates siblings and cousins', () => {
    const children = [[1, 2, 3], [4, 5], [], [6, 7, 8], [], [], [], [9], []];
    const x = tidyTree(children, 0);
    checkTidy(children, x);
    expect(x[0]).toBe(0);
  });

  it('is mirror symmetric', () => {
    const children = [
      [1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ];
    const x = tidyTree(children, 0);
    expect(x[1]).toBeCloseTo(-(x[2] as number), 9);
    expect(x[3]).toBeCloseTo(-(x[8] as number), 9);
  });

  it('packs a small subtree between large ones (apportion)', () => {
    // Root with three children: two deep fans and a leaf in the middle.
    const children: number[][] = [[1, 2, 3], [4, 5, 6], [], [7, 8, 9]];
    const x = tidyTree(children, 0);
    checkTidy(children, x);
    expect((x[2] as number) - (x[1] as number)).toBeCloseTo((x[3] as number) - (x[2] as number), 9);
  });

  it('lays out random trees tidily and handles very deep trees iteratively', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < 20; t++) {
      const n = 60;
      const children: number[][] = Array.from({ length: n }, () => []);
      for (let i = 1; i < n; i++) children[Math.floor(rand() * i)]!.push(i);
      checkTidy(children, tidyTree(children, 0));
    }
    const chain: number[][] = Array.from({ length: 20000 }, (_, i) => (i < 19999 ? [i + 1] : []));
    const x = tidyTree(chain, 0);
    expect(x[19999]).toBe(0);
  });

  it('leaves unreachable nodes NaN', () => {
    const x = tidyTree([[1], [], []], 0);
    expect(Number.isNaN(x[2] as number)).toBe(true);
  });
});

const org: HierarchyInput = {
  name: 'CEO',
  children: [
    {
      name: 'CTO',
      children: [
        { name: 'Web', value: 5 },
        { name: 'Mobile', value: 3 },
        { name: 'Data', value: 2 },
      ],
    },
    { name: 'CFO', children: [{ name: 'Accounting', value: 4 }] },
    { name: 'COO', value: 6 },
  ],
};
const node = (nodes: TreeNode[], name: string) => nodes.find((d) => d.name === name) as TreeNode;

describe('buildTreeModel', () => {
  it('places depths along x and breadth along y (horizontal)', () => {
    const m = buildTreeModel({ width: 600, height: 300, data: org });
    expect(m.nodes.map((d) => d.name)).toEqual([
      'CEO',
      'CTO',
      'Web',
      'Mobile',
      'Data',
      'CFO',
      'Accounting',
      'COO',
    ]);
    const ceo = node(m.nodes, 'CEO');
    const cto = node(m.nodes, 'CTO');
    const web = node(m.nodes, 'Web');
    expect(ceo.x).toBeLessThan(cto.x);
    expect(cto.x).toBeLessThan(web.x);
    expect(cto.y).toBeCloseTo((web.y + node(m.nodes, 'Data').y) / 2, 6);
    expect(cto.value).toBe(10);
    expect(m.hasValues).toBe(true);
    for (const d of m.nodes) {
      expect(d.x).toBeGreaterThan(0);
      expect(d.x).toBeLessThan(600);
      expect(d.y).toBeGreaterThan(0);
      expect(d.y).toBeLessThan(300);
    }
    // One link per non-root node, then the nodes.
    expect(m.marks.filter((x) => x.type === 'line')).toHaveLength(7);
    expect(m.marks.filter((x) => x.type === 'symbol')).toHaveLength(8);
    expect(m.rows).toHaveLength(8);
  });

  it('collapses nodes: descendants are hidden but stay in the table rows', () => {
    const m = buildTreeModel({ width: 600, height: 300, data: org, collapsed: new Set(['CTO']) });
    expect(m.nodes.map((d) => d.name)).toEqual(['CEO', 'CTO', 'CFO', 'Accounting', 'COO']);
    const cto = node(m.nodes, 'CTO');
    expect(cto).toMatchObject({ collapsed: true, childCount: 3, children: [] });
    expect(m.rows.map((r) => r.path.join('/'))).toContain('CEO/CTO/Web');
    // Collapsed parents are larger, filled symbols.
    const mark = m.marks.find((x) => x.key === 'node|CTO') as SymbolMark;
    expect(mark.fill).not.toBe('var(--jc-bg)');
    expect(mark.size).toBeGreaterThan(
      (m.marks.find((x) => x.key === 'node|COO') as SymbolMark).size as number,
    );
    expect(m.labels.find((l) => l.key === 'lbl|CTO')?.text).toBe('CTO (+3)');
  });

  it('lays out vertically and radially', () => {
    const v = buildTreeModel({ width: 500, height: 400, data: org, orientation: 'vertical' });
    expect(node(v.nodes, 'CEO').y).toBeLessThan(node(v.nodes, 'CTO').y);
    const r = buildTreeModel({ width: 500, height: 500, data: org, orientation: 'radial' });
    const ceo = node(r.nodes, 'CEO');
    expect(ceo.x).toBeCloseTo(250, 6);
    expect(ceo.y).toBeCloseTo(250, 6);
    const rWeb = Math.hypot(node(r.nodes, 'Web').x - 250, node(r.nodes, 'Web').y - 250);
    const rCto = Math.hypot(node(r.nodes, 'CTO').x - 250, node(r.nodes, 'CTO').y - 250);
    expect(rWeb).toBeCloseTo(rCto * 2, 6);
    // Leaves spread around the full circle.
    const angles = r.nodes.filter((d) => d.depth === 2).map((d) => d.angle);
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(Math.PI);
  });

  it('draws curved, straight and step links', () => {
    const curved = buildTreeModel({ width: 600, height: 300, data: org });
    const straight = buildTreeModel({ width: 600, height: 300, data: org, link: 'straight' });
    const step = buildTreeModel({ width: 600, height: 300, data: org, link: 'step' });
    const first = (m: typeof curved) => m.marks.find((x) => x.type === 'line') as LineMark;
    expect(first(curved).xs.length).toBe(17);
    expect(first(straight).xs.length).toBe(2);
    expect(first(step).xs.length).toBe(4);
  });

  it('hit tests and navigates (parent, child, same-depth neighbours)', () => {
    const m = buildTreeModel({ width: 600, height: 300, data: org });
    const web = m.nodes.findIndex((d) => d.name === 'Web');
    const cto = m.nodes.findIndex((d) => d.name === 'CTO');
    const d = m.nodes[web]!;
    expect(m.hitTest(d.x + 2, d.y - 2)).toBe(web);
    expect(m.hitTest(-100, -100)).toBe(-1);
    expect(m.neighbor(web, 'parent')).toBe(cto);
    expect(m.neighbor(cto, 'child')).toBe(web);
    expect(m.nodes[m.neighbor(web, 'next')]?.name).toBe('Mobile');
    // Same depth across parents: Data → Accounting.
    const data = m.nodes.findIndex((x) => x.name === 'Data');
    expect(m.nodes[m.neighbor(data, 'next')]?.name).toBe('Accounting');
    // Active marks: links from the root plus the node.
    expect(m.activeMarks(web).filter((x) => x.type === 'line')).toHaveLength(2);
  });

  it('works without values', () => {
    const m = buildTreeModel({
      width: 300,
      height: 200,
      data: { name: 'a', children: [{ name: 'b' }, { name: 'c' }] },
    });
    expect(m.hasValues).toBe(false);
    expect(Number.isNaN(m.nodes[0]!.value)).toBe(true);
    expect(m.nodes).toHaveLength(3);
  });
});
