import type { MarkRenderer, RendererModule } from '@startupjafari/charts-canvas';
import type { Mark } from '@startupjafari/charts-core';
import { render, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { LineChart } from '../charts/cartesian/charts';
import { ScatterChart, SCATTER_CANVAS_THRESHOLD } from '../charts/scatter/ScatterChart';
import { WEBGL_THRESHOLD } from '../internal/rendererChoice';
import { ChartProvider } from '../providers/ChartProvider';

const data = [
  { d: '2025-01-01', v: 1 },
  { d: '2025-01-02', v: 3 },
  { d: '2025-01-03', v: 2 },
];

const root = (c: HTMLElement) => c.querySelector('.jc-root') as HTMLElement;

/** A custom renderer that records what the chart asks of it. */
function recorder(name = 'test-gl', options: { supported?: boolean; throws?: boolean } = {}) {
  const frames: Array<readonly Mark[]> = [];
  const destroy = vi.fn();
  let fail: ((reason: string) => void) | undefined;
  const module: RendererModule = {
    name,
    isSupported: () => options.supported ?? true,
    create: (_canvas, opts) => {
      if (options.throws) throw new Error('no context');
      fail = opts.onFailure;
      const r: MarkRenderer = {
        resize: () => {},
        render: (marks) => frames.push(marks),
        clear: () => {},
        destroy,
      };
      return r;
    },
  };
  return { module, frames, destroy, fail: (reason: string) => fail?.(reason) };
}

// The renderers load lazily; warm the module cache so the first test is not slower.
beforeAll(async () => {
  await Promise.all([
    import('@startupjafari/charts-canvas'),
    import('@startupjafari/charts-webgl'),
  ]);
});

describe('renderer selection', () => {
  it('exposes the decision on the root (SVG by default)', () => {
    const { container } = render(<LineChart data={data} xKey="d" yKey="v" width={400} />);
    expect(root(container).dataset.jcRenderer).toBe('svg');
    expect(root(container).dataset.jcRendererReason).toBe('requested');
  });

  it('draws with a custom renderer module and destroys it on unmount', async () => {
    const r = recorder();
    const { container, unmount } = render(
      <LineChart data={data} xKey="d" yKey="v" width={400} animation={false} renderer={r.module} />,
    );
    expect(root(container).dataset.jcRenderer).toBe('test-gl');
    await waitFor(() => expect(r.frames.length).toBeGreaterThan(0));
    expect(r.frames.at(-1)?.some((m) => m.type === 'line')).toBe(true);
    expect(container.querySelector('canvas.jc-canvas')).toBeTruthy();
    unmount();
    expect(r.destroy).toHaveBeenCalled();
  });

  it('takes the renderer from ChartProvider', async () => {
    const r = recorder('provided');
    const { container } = render(
      <ChartProvider renderer={r.module}>
        <LineChart data={data} xKey="d" yKey="v" width={400} animation={false} />
      </ChartProvider>,
    );
    expect(root(container).dataset.jcRenderer).toBe('provided');
    await waitFor(() => expect(r.frames.length).toBeGreaterThan(0));
  });

  it.each([
    ['unsupported', { supported: false }],
    ['create-failed', { throws: true }],
  ] as const)('falls back to canvas when the renderer is %s', async (cause, options) => {
    const r = recorder('custom', options);
    const { container } = render(
      <LineChart data={data} xKey="d" yKey="v" width={400} renderer={r.module} />,
    );
    await waitFor(() => expect(root(container).dataset.jcRenderer).toBe('canvas'));
    expect(root(container).dataset.jcRendererReason).toBe(`fallback:${cause}`);
  });

  it('falls back to canvas when the renderer reports a failure (context loss)', async () => {
    const r = recorder();
    const { container } = render(
      <LineChart data={data} xKey="d" yKey="v" width={400} animation={false} renderer={r.module} />,
    );
    await waitFor(() => expect(r.frames.length).toBeGreaterThan(0));
    const before = container.querySelector('canvas');
    r.fail('context-lost');
    await waitFor(() => expect(root(container).dataset.jcRenderer).toBe('canvas'));
    expect(root(container).dataset.jcRendererReason).toBe('fallback:context-lost');
    expect(r.destroy).toHaveBeenCalled();
    // A fresh canvas element: the old one holds the lost context.
    expect(container.querySelector('canvas')).not.toBe(before);
  });

  it('renderer="webgl" falls back to canvas without WebGL2 (jsdom)', async () => {
    const { container } = render(
      <LineChart data={data} xKey="d" yKey="v" width={400} renderer="webgl" />,
    );
    expect(root(container).dataset.jcRenderer).toBe('webgl');
    await waitFor(() => expect(root(container).dataset.jcRenderer).toBe('canvas'));
    expect(root(container).dataset.jcRendererReason).toBe('fallback:unsupported');
  });

  it('auto keeps large scenes off WebGL without a hardware GPU', () => {
    expect(WEBGL_THRESHOLD).toBeLessThan(SCATTER_CANVAS_THRESHOLD);
    const huge = Array.from({ length: SCATTER_CANVAS_THRESHOLD + 1 }, (_, i) => ({
      x: i % 1000,
      y: (i * 7) % 977,
    }));
    const { container } = render(
      <ScatterChart data={huge} xKey="x" yKey="y" animation={false} renderer="auto" />,
    );
    expect(root(container).dataset.jcRenderer).toBe('canvas');
    expect(root(container).dataset.jcRendererReason).toBe('auto:no-gpu');
  });
});
