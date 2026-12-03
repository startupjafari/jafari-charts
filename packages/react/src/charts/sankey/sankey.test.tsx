import { buildSankeyModel } from '@startupjafari/charts-core/internal';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SankeyChart } from './SankeyChart';

const energy = [
  { source: 'Coal', target: 'Power', value: 40 },
  { source: 'Gas', target: 'Power', value: 30 },
  { source: 'Gas', target: 'Heat', value: 20 },
  { source: 'Power', target: 'Homes', value: 35 },
  { source: 'Power', target: 'Industry', value: 35 },
  { source: 'Heat', target: 'Homes', value: 20 },
];

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const live = (c: HTMLElement) => c.querySelector('[aria-live]')?.textContent;

/** The same layout the chart computes (to aim the pointer). */
const layout = () =>
  buildSankeyModel({
    width: 600,
    height: 360,
    names: ['Coal', 'Power', 'Gas', 'Heat', 'Homes', 'Industry'],
    colors: Array.from({ length: 6 }, () => 'red'),
    links: energy.map((l) => ({
      source: ['Coal', 'Power', 'Gas', 'Heat', 'Homes', 'Industry'].indexOf(l.source),
      target: ['Coal', 'Power', 'Gas', 'Heat', 'Homes', 'Industry'].indexOf(l.target),
      value: l.value,
    })),
  });

describe('SankeyChart', () => {
  it('draws nodes and flow bands, labels and a from/to data table', () => {
    const { container } = render(
      <SankeyChart data={energy} width={600} height={360} animation={false} />,
    );
    // Six bands (polygons) and six node rectangles.
    expect(container.querySelectorAll('.jc-series path').length).toBeGreaterThanOrEqual(7);
    const labels = Array.from(container.querySelectorAll('.jc-label')).map((t) => t.textContent);
    expect(labels.some((t) => t?.startsWith('Power'))).toBe(true);
    const rows = Array.from(container.querySelectorAll('table tbody tr')).map((r) => r.textContent);
    expect(
      Array.from(container.querySelectorAll('table thead th')).map((t) => t.textContent),
    ).toEqual(['From', 'To', 'Value']);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toBe('CoalPower40');
  });

  it('shows node and flow tooltips on hover', async () => {
    const m = layout();
    const onHover = vi.fn();
    const { container } = render(
      <SankeyChart data={energy} width={600} height={360} animation={false} onHover={onHover} />,
    );
    const power = m.nodes[1]!;
    fireEvent.pointerMove(surface(container), {
      clientX: power.x + power.width / 2,
      clientY: power.y + power.height / 2,
      pointerType: 'mouse',
    });
    await frame();
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.dataset.visible).toBe('true');
    expect(tip.textContent).toContain('Power');
    expect(tip.textContent).toContain('Incoming70');
    expect(tip.textContent).toContain('Outgoing70');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'node', id: 'Power', value: 70 }),
    );
    // Middle of the Gas → Heat band.
    const band = m.links.find((l) => l.source === 2 && l.target === 3)!;
    const k = band.xs.length / 2;
    const mid = Math.floor(k / 2);
    fireEvent.pointerMove(surface(container), {
      clientX: ((band.xs[mid] as number) + (band.xs[band.xs.length - 1 - mid] as number)) / 2,
      clientY: ((band.ys[mid] as number) + (band.ys[band.ys.length - 1 - mid] as number)) / 2,
      pointerType: 'mouse',
    });
    await frame();
    expect(tip.textContent).toContain('Gas → Heat');
    expect(tip.textContent).toContain('40% of Gas');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'link', source: 'Gas', target: 'Heat', value: 20 }),
    );
  });

  it('walks columns and nodes with the keyboard', () => {
    const onClick = vi.fn();
    const { container } = render(
      <SankeyChart data={energy} width={600} height={360} animation={false} onClick={onClick} />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'Home' });
    const first = live(container);
    expect(first).toMatch(/^(Coal|Gas)/);
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live(container)).not.toBe(first);
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toMatch(/^(Power|Heat)/);
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toMatch(/^(Homes|Industry)/);
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ type: 'node' }));
  });

  it('reads custom keys, declared nodes and drops cycles', () => {
    const rows = [
      { from: 'a', to: 'b', n: 5 },
      { from: 'b', to: 'c', n: 3 },
      { from: 'c', to: 'a', n: 1 },
    ];
    const { container } = render(
      <SankeyChart
        data={rows}
        sourceKey="from"
        targetKey="to"
        valueKey="n"
        nodes={[{ id: 'a', name: 'Alpha' }]}
        orientation="vertical"
        linkColor="gradient"
        width={600}
        height={360}
        animation={false}
      />,
    );
    const texts = Array.from(container.querySelectorAll('table tbody tr')).map(
      (r) => r.textContent,
    );
    expect(texts).toContain('Alphab5');
    // The flow closing the cycle is left out.
    expect(texts).toHaveLength(2);
  });

  it('shows the empty state without flows', () => {
    render(<SankeyChart data={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No data');
  });
});
