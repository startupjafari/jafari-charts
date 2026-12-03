import { BarChart } from '@startupjafari/charts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chart } from './index';

const data = [
  { month: 'Jan', v: 10, w: 3 },
  { month: 'Feb', v: 40, w: 5 },
  { month: 'Mar', v: 25, w: 8 },
];

let node: HTMLDivElement;
afterEach(() => node?.remove());
const element = () => {
  node = document.createElement('div');
  document.body.appendChild(node);
  return node;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

// Svelte calls an action as a plain function: `chart(node, params)` on mount, `update` on
// new parameters and `destroy` on unmount. The tests do exactly that.
describe('chart action', () => {
  it('mounts a component chart, updates props, resets removed ones and destroys', async () => {
    const el = element();
    const onReady = vi.fn();
    const action = chart(el, {
      type: BarChart,
      data,
      xKey: 'month',
      yKey: 'v',
      width: 500,
      animation: false,
      title: 'Sales',
      onReady,
    });
    const root = () => el.querySelector('.jc-root') as HTMLElement;
    expect(root().getAttribute('aria-label')).toBe('Sales');
    await tick();
    expect(onReady).toHaveBeenCalledTimes(1);

    action.update({ type: BarChart, data, xKey: 'month', yKey: 'v', width: 400, animation: false });
    expect(el.querySelector('svg.jc-surface')?.getAttribute('width')).toBe('400');
    // `title` was removed: back to the default accessible name; `onReady` is not a chart prop.
    expect(root().getAttribute('aria-label')).toBe('Chart');
    expect(onReady).toHaveBeenCalledTimes(1);

    action.destroy();
    expect(el.innerHTML).toBe('');
  });

  it('loads named types and remounts when the type changes', async () => {
    const el = element();
    const onReady = vi.fn();
    const action = chart(el, {
      type: 'line',
      data,
      xKey: 'month',
      series: [{ key: 'v' }, { key: 'w' }],
      width: 500,
      animation: false,
      onReady,
    });
    await tick();
    expect(el.querySelectorAll('.jc-series')).toHaveLength(2);
    action.update({ type: 'donut', data, labelKey: 'month', valueKey: 'v', width: 300, onReady });
    await tick();
    expect(onReady).toHaveBeenCalledTimes(2);
    expect(el.querySelectorAll('.jc-root')).toHaveLength(1);
    expect(el.querySelector('.jc-axis')).toBeNull(); // a donut now, not the line chart
    action.destroy();
    expect(el.innerHTML).toBe('');
  });

  it('reports a type that cannot be loaded', async () => {
    const onError = vi.fn();
    const action = chart(element(), { type: 'nope' as 'line', data, xKey: 'month', onError });
    await tick();
    expect(String(onError.mock.lastCall?.[0])).toMatch(/unknown chart type/);
    action.destroy();
  });
});
