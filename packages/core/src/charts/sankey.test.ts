import { describe, expect, it } from 'vitest';
import { sankeyLayout, type SankeyLinkInput } from '../algorithms/sankey';
import type { PolygonMark } from '../scene/marks';
import { buildSankeyModel } from './sankey';

// Energy-style flows: two sources, a hub, three uses.
const names = ['Coal', 'Gas', 'Power', 'Homes', 'Industry', 'Losses'];
const links: SankeyLinkInput[] = [
  { source: 0, target: 2, value: 40 },
  { source: 1, target: 2, value: 60 },
  { source: 2, target: 3, value: 35 },
  { source: 2, target: 4, value: 45 },
  { source: 2, target: 5, value: 20 },
  { source: 1, target: 4, value: 15 },
];
const colors = names.map((_, i) => `var(--jc-series-${i + 1})`);

describe('sankeyLayout', () => {
  it('puts nodes in columns by longest path and sizes them by max(in, out)', () => {
    const l = sankeyLayout(names.length, links, { along: 600, across: 300 });
    expect(l.layers).toHaveLength(3);
    expect(l.nodes.map((n) => n.layer)).toEqual([0, 0, 1, 2, 2, 2]);
    expect(l.nodes[2]?.value).toBe(100);
    expect(l.nodes[1]?.value).toBe(75);
    expect(l.nodes[4]?.value).toBe(60);
    // Columns are spread over the whole length.
    expect(l.nodes[0]?.a0).toBe(0);
    expect(l.nodes[3]?.a1).toBe(600);
  });

  it('keeps every column inside the extent without overlaps', () => {
    const l = sankeyLayout(names.length, links, { along: 600, across: 300, nodePadding: 12 });
    for (const col of l.layers) {
      const ns = col.map((i) => l.nodes[i]!).sort((a, b) => a.b0 - b.b0);
      for (const n of ns) {
        expect(n.b0).toBeGreaterThanOrEqual(-1e-6);
        expect(n.b1).toBeLessThanOrEqual(300 + 1e-6);
        expect(n.b1 - n.b0).toBeCloseTo(n.value * l.scale, 6);
      }
      for (let k = 1; k < ns.length; k++)
        expect(ns[k]!.b0 - ns[k - 1]!.b1).toBeGreaterThanOrEqual(12 - 1e-6);
    }
  });

  it('stacks the links of a node within its breadth', () => {
    const l = sankeyLayout(names.length, links, { along: 600, across: 300 });
    for (const n of l.nodes) {
      if (!n.value) continue;
      for (const [list, end] of [
        [n.outLinks, 'b0'],
        [n.inLinks, 'b1'],
      ] as const) {
        let prev = n.b0;
        for (const li of list) {
          const link = l.links.find((x) => x.index === li)!;
          expect(link[end] - link.width / 2).toBeCloseTo(prev, 6);
          prev += link.width;
        }
        expect(prev).toBeLessThanOrEqual(n.b1 + 1e-6);
      }
    }
  });

  it('aligns sinks right with justify and left with left', () => {
    const extra: SankeyLinkInput[] = [...links, { source: 0, target: 3, value: 5 }];
    const justify = sankeyLayout(names.length, extra, { along: 600, across: 300 });
    expect(justify.nodes[3]?.layer).toBe(2);
    const left = sankeyLayout(
      6,
      [
        { source: 0, target: 1, value: 1 },
        { source: 1, target: 2, value: 1 },
        { source: 3, target: 2, value: 1 },
      ],
      {
        along: 600,
        across: 300,
        align: 'left',
      },
    );
    expect(left.nodes[3]?.layer).toBe(0);
    const right = sankeyLayout(
      4,
      [
        { source: 0, target: 1, value: 1 },
        { source: 1, target: 2, value: 1 },
        { source: 3, target: 2, value: 1 },
      ],
      {
        along: 600,
        across: 300,
        align: 'right',
      },
    );
    expect(right.nodes[3]?.layer).toBe(1);
  });

  it('drops links that close a cycle and ignores invalid links', () => {
    const l = sankeyLayout(
      3,
      [
        { source: 0, target: 1, value: 5 },
        { source: 1, target: 2, value: 5 },
        { source: 2, target: 0, value: 2 },
        { source: 1, target: 1, value: 9 },
        { source: 0, target: 7, value: 1 },
        { source: 0, target: 2, value: Number.NaN },
      ],
      { along: 300, across: 200 },
    );
    expect(l.cycles).toEqual([2]);
    expect(l.links.map((x) => x.index)).toEqual([0, 1]);
    expect(l.nodes.map((n) => n.layer)).toEqual([0, 1, 2]);
  });

  it('is deterministic and handles nodes without flows', () => {
    const a = sankeyLayout(7, links, { along: 500, across: 250 });
    const b = sankeyLayout(7, links, { along: 500, across: 250 });
    expect(a).toEqual(b);
    expect(a.nodes[6]).toMatchObject({ value: 0, layer: -1 });
  });
});

describe('buildSankeyModel', () => {
  const spec = { width: 600, height: 320, names, colors, links };

  it('draws bands below node rects and labels every node', () => {
    const m = buildSankeyModel(spec);
    const bands = m.marks.filter((x) => x.type === 'polygon') as PolygonMark[];
    expect(bands).toHaveLength(links.length);
    expect(m.marks.slice(links.length).every((x) => x.type === 'rect')).toBe(true);
    // Bands start at the source node's edge and end at the target's.
    const band = m.links[0]!;
    const s = m.nodes[band.source]!;
    const t = m.nodes[band.target]!;
    expect(band.xs[0]).toBeCloseTo(s.x + s.width, 6);
    expect(band.xs[band.xs.length / 2 - 1]).toBeCloseTo(t.x, 6);
    expect(bands[0]?.fill).toBe(colors[0]);
    expect(m.labels.filter((l) => l.key.startsWith('lbl|'))).toHaveLength(6);
    // Last column labels sit left of their nodes.
    const homes = m.labels.find((l) => l.key === 'lbl|3')!;
    expect(homes.anchor).toBe('end');
  });

  it('hit tests nodes first, then bands, and lists connections', () => {
    const m = buildSankeyModel(spec);
    const hub = m.nodes[2]!;
    expect(m.hitTest(hub.x + hub.width / 2, hub.y + hub.height / 2)).toBe(2);
    const a = m.anchor(names.length + 3);
    expect(m.hitTest(a.x, a.y)).toBe(names.length + 3);
    expect(m.hitTest(-50, -50)).toBe(-1);
    const active = m.activeMarks(2);
    // Five bands touch the hub, plus the hub and its five neighbours.
    expect(active.filter((x) => x.type === 'polygon')).toHaveLength(5);
    expect(active.filter((x) => x.type === 'rect')).toHaveLength(6);
  });

  it('navigates columns and nodes', () => {
    const m = buildSankeyModel(spec);
    expect(m.neighbor(0, 'nextLayer')).toBe(2);
    expect(m.neighbor(2, 'prevLayer')).toBeGreaterThanOrEqual(0);
    const col = m.layers[2]!;
    expect(m.neighbor(col[0]!, 'next')).toBe(col[1]);
    expect(m.neighbor(col.at(-1)!, 'next')).toBe(col.at(-1));
  });

  it('flows top to bottom when vertical and supports gradients', () => {
    const m = buildSankeyModel({ ...spec, orientation: 'vertical', linkColor: 'gradient' });
    const coal = m.nodes[0]!;
    const homes = m.nodes[3]!;
    expect(coal.y).toBeLessThan(homes.y);
    expect(coal.height).toBeLessThan(coal.width);
    const band = m.marks.find((x) => x.type === 'polygon') as PolygonMark;
    expect(typeof band.fill).toBe('object');
  });
});
