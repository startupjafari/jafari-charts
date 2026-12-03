import { afterEach, describe, expect, it } from 'vitest';
import { BarChart, LineChart } from '../charts/cartesian/charts';
import { CHART_TYPES, createChart, isChartType, loadChart } from './createChart';

const data = [
  { month: 'Jan', v: 10, w: 3 },
  { month: 'Feb', v: 40, w: 5 },
  { month: 'Mar', v: 25, w: 8 },
];

let host: HTMLDivElement;
afterEach(() => host?.remove());
const mountPoint = () => {
  host = document.createElement('div');
  document.body.appendChild(host);
  return host;
};

describe('createChart', () => {
  it('mounts a component synchronously, updates by merging props and unmounts', () => {
    const el = mountPoint();
    const chart = createChart(el, BarChart, {
      data,
      xKey: 'month',
      yKey: 'v',
      width: 500,
      animation: false,
      title: 'Sales',
    });
    expect(chart.element).toBe(el);
    const root = el.querySelector('.jc-root') as HTMLElement;
    expect(root.getAttribute('aria-label')).toBe('Sales');
    expect(el.querySelector('svg.jc-surface')?.getAttribute('width')).toBe('500');

    chart.update({ title: 'Revenue', width: 400 });
    expect(el.querySelector('.jc-root')?.getAttribute('aria-label')).toBe('Revenue');
    expect(el.querySelector('svg.jc-surface')?.getAttribute('width')).toBe('400');
    // Other props are kept.
    expect(chart.props.xKey).toBe('month');
    expect(chart.props.data).toBe(data);

    chart.update({ title: undefined });
    expect(el.querySelector('.jc-root')?.getAttribute('aria-label')).toBe('Chart');

    chart.destroy();
    expect(el.innerHTML).toBe('');
    chart.destroy(); // idempotent
    chart.update({ title: 'ignored' });
    expect(el.innerHTML).toBe('');
  });

  it('loads a chart type by name on demand', async () => {
    const el = mountPoint();
    const chart = createChart(el, 'line', {
      data,
      xKey: 'month',
      series: [{ key: 'v' }, { key: 'w' }],
      width: 500,
      animation: false,
    });
    expect(el.querySelector('.jc-root')).toBeNull(); // the family is still loading
    await chart.ready;
    expect(el.querySelectorAll('.jc-series')).toHaveLength(2);
    chart.update({ hiddenSeries: ['w'] });
    expect(el.querySelectorAll('.jc-series')).toHaveLength(1);
    chart.destroy();
  });

  it('loads every named type', async () => {
    expect(CHART_TYPES).toHaveLength(31);
    expect(isChartType('donut')).toBe(true);
    expect(isChartType('toString')).toBe(false);
    for (const type of CHART_TYPES) expect(typeof (await loadChart(type))).toBe('function');
    expect(await loadChart('bar')).toBe(BarChart);
    await expect(loadChart('nope' as 'bar')).rejects.toThrow(/unknown chart type/);
  });

  it('rejects an unknown type without an unhandled rejection, and needs an element', async () => {
    const el = mountPoint();
    const chart = createChart(el, 'nope' as 'line', { data, xKey: 'month', yKey: 'v' });
    await expect(chart.ready).rejects.toThrow(/unknown chart type "nope"/);
    chart.destroy();
    expect(() =>
      createChart(null as unknown as Element, LineChart, { data, xKey: 'month', yKey: 'v' }),
    ).toThrow(/element is required/);
  });

  it('a chart destroyed before its type loaded never renders', async () => {
    const el = mountPoint();
    const chart = createChart(el, 'bar', { data, xKey: 'month', yKey: 'v' });
    chart.destroy();
    await chart.ready;
    expect(el.innerHTML).toBe('');
  });
});
