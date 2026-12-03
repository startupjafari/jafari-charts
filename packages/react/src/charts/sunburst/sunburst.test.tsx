import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SunburstDatum } from './SunburstChart';
import { SunburstChart } from './SunburstChart';

const shop: SunburstDatum = {
  name: 'Shop',
  children: [
    {
      name: 'Electronics',
      children: [
        {
          name: 'Phones',
          children: [
            { name: 'Smart', value: 480 },
            { name: 'Basic', value: 120 },
          ],
        },
        { name: 'Laptops', value: 300 },
        { name: 'Audio', value: 100 },
      ],
    },
    {
      name: 'Grocery',
      children: [
        { name: 'Fruit', value: 200 },
        { name: 'Bakery', value: 150 },
        { name: 'Dairy', value: 50 },
      ],
    },
    { name: 'Books', value: 100 },
    { name: 'Garden', value: 0 },
  ],
};

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const live = (c: HTMLElement) => c.querySelector('[aria-live]')?.textContent;
const label = (c: HTMLElement, text: string) =>
  Array.from(c.querySelectorAll('.jc-label')).find((t) => t.textContent === text) as
    SVGTextElement | undefined;
/** The anchor of the label reading `text` (radial labels sit on their arc). */
const pointAt = (c: HTMLElement, text: string) => {
  const l = label(c, text);
  if (!l) throw new Error(`no label ${text}`);
  return { clientX: Number(l.getAttribute('x')), clientY: Number(l.getAttribute('y')) };
};

describe('SunburstChart', () => {
  it('renders rings, a legend of the top-level categories and a data table', () => {
    const { container } = render(
      <SunburstChart data={shop} width={600} height={400} animation={false} />,
    );
    // One group per visible top-level branch.
    expect(container.querySelectorAll('.jc-series')).toHaveLength(3);
    expect(label(container, 'Electronics')).toBeTruthy();
    const items = Array.from(container.querySelectorAll('.jc-legend-item'));
    expect(items.map((b) => b.textContent)).toEqual(['Electronics67%', 'Grocery27%', 'Books6.7%']);
    const rows = Array.from(container.querySelectorAll('table tbody tr')).map((r) => r.textContent);
    expect(rows).toHaveLength(11);
    expect(rows[0]).toBe('Electronics1,00067%');
    expect(rows).toContain('Electronics › Phones › Smart48032%');
    // The centre shows the total.
    expect(container.textContent).toContain('1,500');
  });

  it('navigates rings with the keyboard: along a ring, out to children, back to parents', () => {
    const onClick = vi.fn();
    const { container } = render(
      <SunburstChart data={shop} width={600} height={400} animation={false} onClick={onClick} />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toContain('Electronics: 1,000 · 67%');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toContain('Grocery: 400 · 27%');
    fireEvent.keyDown(img, { key: 'ArrowLeft' });
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live(container)).toContain('Phones: 600 · 40%');
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live(container)).toContain('Smart: 480');
    fireEvent.keyDown(img, { key: 'ArrowUp' });
    expect(live(container)).toContain('Phones');
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Phones', path: ['Electronics', 'Phones'], depth: 2 }),
    );
  });

  it('zooms into an arc on click and back out from the centre, Backspace or the breadcrumb', () => {
    const onPath = vi.fn();
    const { container } = render(
      <SunburstChart
        data={shop}
        width={600}
        height={400}
        animation={false}
        onDrilldownPathChange={onPath}
      />,
    );
    expect(container.querySelector('nav')).toBeNull();
    fireEvent.click(surface(container), pointAt(container, 'Electronics'));
    expect(onPath).toHaveBeenLastCalledWith(['Electronics']);
    expect(container.querySelector('nav')?.textContent).toContain('Shop›Electronics');
    expect(label(container, 'Grocery')).toBeUndefined();
    // Phones now forms the first ring; zoom one level deeper.
    fireEvent.click(surface(container), pointAt(container, 'Phones'));
    expect(onPath).toHaveBeenLastCalledWith(['Electronics', 'Phones']);
    fireEvent.keyDown(screen.getByRole('img'), { key: 'Backspace' });
    expect(onPath).toHaveBeenLastCalledWith(['Electronics']);
    // A click in the hole zooms out.
    const svg = surface(container);
    const box = { clientX: 300, clientY: (400 + 34) / 2 };
    fireEvent.pointerDown(svg, { ...box, pointerId: 1, pointerType: 'mouse', button: 0 });
    fireEvent.pointerUp(svg, { ...box, pointerId: 1, pointerType: 'mouse', button: 0 });
    expect(onPath).toHaveBeenLastCalledWith([]);
    expect(container.querySelector('nav')).toBeNull();
    // Leaves do not zoom.
    fireEvent.click(surface(container), pointAt(container, 'Books'));
    expect(container.querySelector('nav')).toBeNull();
  });

  it('shows a tooltip with the share of the parent on hover', async () => {
    const onHover = vi.fn();
    const { container } = render(
      <SunburstChart data={shop} width={600} height={400} animation={false} onHover={onHover} />,
    );
    fireEvent.pointerMove(surface(container), {
      ...pointAt(container, 'Laptops'),
      pointerType: 'mouse',
    });
    await frame();
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.dataset.visible).toBe('true');
    expect(tip.textContent).toContain('Laptops300 · 20%');
    expect(tip.textContent).toContain('30% of Electronics');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Laptops', leaf: true }),
    );
  });

  it('hides a branch from the legend and builds from flat rows', () => {
    const { container } = render(
      <SunburstChart data={shop} width={600} height={400} animation={false} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Electronics/ }));
    expect(container.querySelectorAll('.jc-series')).toHaveLength(2);
    expect(container.querySelectorAll('table tbody tr')).toHaveLength(5);
  });

  it('builds the hierarchy from flat rows and handles empty data', () => {
    const rows = [
      { region: 'North', city: 'Astana', amount: 40 },
      { region: 'North', city: 'Kokshetau', amount: 25 },
      { region: 'South', city: 'Almaty', amount: 90 },
    ];
    const flat = render(
      <SunburstChart
        data={rows}
        groupKey="region"
        labelKey="city"
        valueKey="amount"
        width={600}
        animation={false}
      />,
    );
    const texts = Array.from(flat.container.querySelectorAll('table tbody tr')).map(
      (r) => r.textContent,
    );
    expect(texts).toContain('North › Astana4026%');
    flat.unmount();
    render(<SunburstChart data={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No data');
  });
});
