import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GeoChart } from './geo/GeoChart';
import { NetworkChart } from './network/NetworkChart';
import { SankeyChart } from './sankey/SankeyChart';
import { SunburstChart } from './sunburst/SunburstChart';
import { TreeChart } from './tree/TreeChart';

const tree = {
  name: 'Root',
  children: [
    {
      name: 'A',
      children: [
        { name: 'A1', value: 3 },
        { name: 'A2', value: 2 },
      ],
    },
    { name: 'B', value: 4 },
  ],
};
const square = (x: number, y: number) => ({
  type: 'Feature',
  id: `${x}:${y}`,
  properties: { name: `Cell ${x}:${y}` },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + 10, y],
        [x + 10, y + 10],
        [x, y + 10],
        [x, y],
      ],
    ],
  },
});

describe('hierarchy, flow, graph and map charts on the server (no DOM)', () => {
  it('render deterministic HTML at the initial width', () => {
    expect(typeof window).toBe('undefined');
    const charts = [
      <SunburstChart key="s" data={tree} />,
      <SankeyChart
        key="k"
        data={[
          { source: 'a', target: 'b', value: 3 },
          { source: 'b', target: 'c', value: 2 },
        ]}
      />,
      <TreeChart key="t" data={tree} orientation="radial" />,
      <NetworkChart
        key="n"
        nodes={[{ id: 1 }, { id: 2 }, { id: 3, group: 'x' }]}
        links={[
          { source: 1, target: 2 },
          { source: 2, target: 3 },
        ]}
      />,
      <GeoChart
        key="g"
        features={[square(0, 0), square(10, 0)]}
        data={[{ id: '0:0', value: 1 }]}
        points={[{ lon: 5, lat: 5, value: 2 }]}
      />,
    ];
    for (const chart of charts) {
      const html = renderToString(chart);
      expect(html).toContain('<svg');
      expect(html).toContain('class="jc-root"');
      expect(html).toContain('width="640"');
      expect(renderToString(chart)).toBe(html);
    }
  });
});
