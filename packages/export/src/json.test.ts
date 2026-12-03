import { describe, expect, it } from 'vitest';
import { chartJson, chartSeries, toJson, toJsonBlob } from './json';

describe('JSON export', () => {
  const rows = [
    { month: new Date(Date.UTC(2025, 0, 1)), revenue: 1200, cost: Number.NaN, note: 'a' },
    { month: new Date(Date.UTC(2025, 1, 1)), revenue: 1400, cost: 900, note: 2 },
  ];

  it('writes data, inferred column types and series metadata', () => {
    const doc = chartJson(rows, {
      title: 'Revenue',
      series: [{ key: 'revenue', label: 'Revenue', color: '#2563eb' }],
      meta: { unit: 'USD' },
      timestamp: new Date(Date.UTC(2025, 5, 1)),
    });
    expect(doc).toEqual({
      format: 'jafari-charts',
      version: 1,
      title: 'Revenue',
      exportedAt: '2025-06-01T00:00:00.000Z',
      columns: [
        { key: 'month', type: 'date' },
        { key: 'revenue', type: 'number' },
        { key: 'cost', type: 'number' },
        { key: 'note', type: 'mixed' },
      ],
      series: [{ key: 'revenue', label: 'Revenue', color: '#2563eb' }],
      data: [
        { month: '2025-01-01T00:00:00.000Z', revenue: 1200, cost: null, note: 'a' },
        { month: '2025-02-01T00:00:00.000Z', revenue: 1400, cost: 900, note: 2 },
      ],
      meta: { unit: 'USD' },
    });
  });

  it('serialises selected columns without a timestamp', () => {
    const json = toJson(rows, { columns: ['revenue'], timestamp: false, space: 0 });
    expect(json).toBe(
      '{"format":"jafari-charts","version":1,"columns":[{"key":"revenue","type":"number"}],"series":[],"data":[{"revenue":1200},{"revenue":1400}]}\n',
    );
    expect(JSON.parse(toJson([])).columns).toEqual([]);
    expect(toJsonBlob(rows).type).toBe('application/json;charset=utf-8');
  });

  it('reads series and the title from a rendered legend', () => {
    document.body.innerHTML = `
      <div class="jc-root" aria-label="Sales">
        <button class="jc-legend-item" aria-pressed="true"><svg><rect style="fill: rgb(1, 2, 3)"></rect></svg><span class="jc-legend-text">North</span></button>
        <button class="jc-legend-item" aria-pressed="false"><svg><line style="stroke: rgb(4, 5, 6)"></line></svg><span class="jc-legend-text">South</span></button>
      </div>`;
    const root = document.querySelector('.jc-root') as Element;
    expect(chartSeries(root)).toEqual({
      title: 'Sales',
      series: [
        { label: 'North', color: 'rgb(1, 2, 3)' },
        { label: 'South', color: 'rgb(4, 5, 6)', hidden: true },
      ],
    });
    expect(chartSeries(document.createElement('div'))).toEqual({ series: [] });
  });
});
