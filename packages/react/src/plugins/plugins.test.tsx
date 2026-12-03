import { act, fireEvent, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LineChart, BarChart } from '../charts/cartesian/charts';
import { DonutChart } from '../charts/polar/PieChart';
import { useChart } from '../providers/ChartContext';
import { ChartProvider } from '../providers/ChartProvider';
import { eventMarkersPlugin, thresholdBandPlugin, watermarkPlugin } from './builtin';
import { mergePlugins } from './merge';
import { definePlugin, type ChartPlugin, type ChartPluginLayerProps } from './types';

const data = [
  { month: 'Jan', v: 10 },
  { month: 'Feb', v: 40 },
  { month: 'Mar', v: 25 },
  { month: 'Apr', v: 60 },
];

const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const layers = (c: HTMLElement) => c.querySelector('.jc-layers') as HTMLElement;

describe('plugin API', () => {
  it('merges provider and chart plugins; a chart plugin replaces one with the same name', () => {
    const a = definePlugin({ name: 'a' });
    const b = { name: 'b' };
    const a2 = { name: 'a' };
    expect(mergePlugins(undefined, undefined)).toEqual([]);
    expect(mergePlugins([a], undefined)).toEqual([a]);
    expect(mergePlugins(undefined, [b])).toEqual([b]);
    expect(mergePlugins([a, b], [a2])).toEqual([b, a2]);
  });

  it('draws background layers under the data and foreground/html layers above it', () => {
    function Back({ chart }: ChartPluginLayerProps) {
      return <rect data-testid="back" width={chart.plot.width} height={10} />;
    }
    function Front() {
      // Layers can use the chart context directly.
      const { series, renderer } = useChart();
      return <text data-testid="front">{`${series.length}:${renderer}`}</text>;
    }
    function Html({ chart }: ChartPluginLayerProps) {
      return <div data-testid="html">{chart.width}</div>;
    }
    const plugin: ChartPlugin = { name: 'p', background: Back, foreground: Front, html: Html };
    const { container, getByTestId } = render(
      <LineChart
        data={data}
        xKey="month"
        yKey="v"
        width={600}
        animation={false}
        plugins={[plugin]}
      />,
    );
    const children = Array.from(layers(container).children);
    const back = children.findIndex((el) => el.contains(getByTestId('back')));
    const staticLayer = children.findIndex((el) => el.classList.contains('jc-static'));
    const front = children.findIndex((el) => el.contains(getByTestId('front')));
    const surfaceIndex = children.indexOf(surface(container));
    expect(back).toBe(0);
    expect(back).toBeLessThan(staticLayer);
    expect(front).toBeGreaterThan(surfaceIndex);
    expect(getByTestId('front').textContent).toBe('1:svg');
    expect(getByTestId('html').textContent).toBe('600');
    // Plugin layers never take pointer events and are hidden from assistive technology.
    const backSvg = children[back] as SVGSVGElement;
    expect(backSvg.style.pointerEvents).toBe('none');
    expect(backSvg.getAttribute('aria-hidden')).toBe('true');
  });

  it('applies provider plugins to every chart and renders nothing without plugins', () => {
    const { container } = render(
      <ChartProvider plugins={[watermarkPlugin({ text: 'Draft' })]}>
        <LineChart data={data} xKey="month" yKey="v" width={600} animation={false} />
        <DonutChart data={data} labelKey="month" valueKey="v" width={300} animation={false} />
      </ChartProvider>,
    );
    expect(container.querySelectorAll('.jc-watermark')).toHaveLength(2);
    const plain = render(<LineChart data={data} xKey="month" yKey="v" width={600} />);
    expect(plain.container.querySelector('.jc-plugin')).toBeNull();
  });

  it('reports hover, click (pointer and keyboard) and zoom events', async () => {
    const onHover = vi.fn();
    const onClick = vi.fn();
    const onZoom = vi.fn();
    const series = Array.from({ length: 50 }, (_, i) => ({ t: i, v: Math.sin(i / 5) }));
    const { container } = render(
      <LineChart
        data={series}
        xKey="t"
        yKey="v"
        zoom
        width={600}
        animation={false}
        plugins={[{ name: 'events', onHover, onClick, onZoom }]}
      />,
    );
    fireEvent.pointerMove(surface(container), { clientX: 300, clientY: 100, pointerType: 'mouse' });
    await frame();
    expect(onHover).toHaveBeenCalledTimes(1);
    const [event, chart] = onHover.mock.lastCall as [
      { item: { position: number }; source: string },
      { adapter: unknown },
    ];
    expect(event.source).toBe('pointer');
    expect(event.item.position).toBeGreaterThan(0);
    expect(chart.adapter).toBeTruthy();
    // Moving within the same item reports nothing new.
    fireEvent.pointerMove(surface(container), { clientX: 301, clientY: 120, pointerType: 'mouse' });
    await frame();
    expect(onHover).toHaveBeenCalledTimes(1);

    fireEvent.click(surface(container), { clientX: 300, clientY: 100 });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'pointer',
        item: expect.objectContaining({ position: event.item.position }),
      }),
      expect.anything(),
    );
    fireEvent.pointerLeave(surface(container), { pointerType: 'mouse' });
    expect(onHover).toHaveBeenLastCalledWith({ item: null, source: null }, expect.anything());

    const img = layers(container);
    act(() => img.focus());
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'keyboard' }),
      expect.anything(),
    );

    act(() => {
      surface(container).dispatchEvent(
        new WheelEvent('wheel', {
          clientX: 300,
          clientY: 150,
          deltaY: -300,
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    expect(onZoom).toHaveBeenCalledTimes(1);
    const zoom = onZoom.mock.lastCall?.[0] as { axis: string; domain: [number, number] };
    expect(zoom.axis).toBe('x');
    expect(zoom.domain[1] - zoom.domain[0]).toBeLessThan(49);
    fireEvent.doubleClick(surface(container));
    expect(onZoom).toHaveBeenLastCalledWith(
      { axis: 'x', domain: null, instant: false },
      expect.anything(),
    );
  });

  it('renders on the server', () => {
    const html = renderToString(
      <LineChart
        data={data}
        xKey="month"
        yKey="v"
        plugins={[
          watermarkPlugin({ text: 'SSR' }),
          thresholdBandPlugin({ bands: [{ from: 20, to: 30 }] }),
        ]}
      />,
    );
    expect(html).toContain('jc-watermark');
    expect(html).toContain('jc-ref-area');
  });
});

describe('built-in plugins', () => {
  it('watermark: centre (rotated, faint) or a corner', () => {
    const { container, rerender } = render(
      <BarChart
        data={data}
        xKey="month"
        yKey="v"
        width={600}
        animation={false}
        plugins={[watermarkPlugin({ text: 'Draft' })]}
      />,
    );
    const text = container.querySelector('.jc-watermark') as SVGTextElement;
    expect(text.textContent).toBe('Draft');
    expect(text.getAttribute('text-anchor')).toBe('middle');
    expect(text.getAttribute('transform')).toMatch(/^rotate\(-20 /);
    expect(text.style.opacity).toBe('0.08');
    rerender(
      <BarChart
        data={data}
        xKey="month"
        yKey="v"
        width={600}
        animation={false}
        plugins={[
          watermarkPlugin({ text: 'Source: survey', position: 'bottom-right', opacity: 0.6 }),
        ]}
      />,
    );
    const corner = container.querySelector('.jc-watermark') as SVGTextElement;
    expect(corner.getAttribute('text-anchor')).toBe('end');
    expect(corner.getAttribute('transform')).toBeNull();
    expect(corner.style.opacity).toBe('0.6');
  });

  it('threshold bands: value-axis areas and lines under the data, clipped to the plot', () => {
    const { container } = render(
      <LineChart
        data={data}
        xKey="month"
        yKey="v"
        width={600}
        animation={false}
        plugins={[
          thresholdBandPlugin({
            bands: [
              { from: 20, to: 40, label: 'Target', color: 'green', opacity: 0.2 },
              { from: 50 },
            ],
            lines: [{ value: 45, label: 'Limit' }],
          }),
        ]}
      />,
    );
    const layer = container.querySelector('.jc-plugin-background') as SVGSVGElement;
    const areas = layer.querySelectorAll('.jc-ref-area');
    expect(areas).toHaveLength(2);
    const first = areas[0] as SVGRectElement;
    expect(Number(first.getAttribute('height'))).toBeGreaterThan(0);
    expect(first.style.fill).toBe('green');
    expect(layer.textContent).toContain('Target');
    expect(layer.textContent).toContain('Limit');
    expect(layer.querySelector('clipPath rect')).toBeTruthy();
    // Pie charts have no value axis: the plugin draws nothing there.
    const pie = render(
      <DonutChart
        data={data}
        labelKey="month"
        valueKey="v"
        width={300}
        plugins={[thresholdBandPlugin({ bands: [{ from: 1 }] })]}
      />,
    );
    expect(pie.container.querySelector('.jc-ref-area')).toBeNull();
  });

  it('event markers: lines at x values, the one at the active item emphasised', async () => {
    const { container } = render(
      <BarChart
        data={data}
        xKey="month"
        yKey="v"
        width={600}
        animation={false}
        plugins={[
          eventMarkersPlugin({
            events: [
              { x: 'Feb', label: 'Launch' },
              { x: 'Apr', label: 'Campaign', color: 'red' },
              { x: 'Dec', label: 'Not on the axis' },
            ],
          }),
        ]}
      />,
    );
    const groups = () => Array.from(container.querySelectorAll('.jc-event-markers > g'));
    expect(groups().map((g) => g.textContent)).toEqual(['Launch', 'Campaign']);
    const line = groups()[1]?.querySelector('line') as SVGLineElement;
    expect(line.getAttribute('x1')).toBe(line.getAttribute('x2'));
    expect(line.style.stroke).toBe('red');
    expect(groups().some((g) => g.hasAttribute('data-active'))).toBe(false);
    // Hover the last bar (April).
    const x = Number(line.getAttribute('x1'));
    fireEvent.pointerMove(surface(container), { clientX: x, clientY: 200, pointerType: 'mouse' });
    await frame();
    expect(groups()[1]?.hasAttribute('data-active')).toBe(true);
    expect(groups()[0]?.hasAttribute('data-active')).toBe(false);
  });
});
