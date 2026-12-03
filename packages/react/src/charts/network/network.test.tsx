import { buildNetworkModel, forceLayout } from '@startupjafari/charts-core/internal';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NetworkChart } from './NetworkChart';

const nodes = [
  { id: 'ana', name: 'Ana', group: 'Design' },
  { id: 'ben', name: 'Ben', group: 'Design' },
  { id: 'cai', name: 'Cai', group: 'Code' },
  { id: 'dan', name: 'Dan', group: 'Code' },
  { id: 'eva', name: 'Eva', group: 'Code' },
  { id: 'fox', name: 'Fox', group: 'Ops' },
];
const links = [
  { source: 'ana', target: 'ben' },
  { source: 'ben', target: 'cai' },
  { source: 'cai', target: 'dan' },
  { source: 'dan', target: 'eva' },
  { source: 'eva', target: 'cai' },
  { source: 'eva', target: 'fox' },
  { source: 'ana', target: 'missing' },
];

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const live = (c: HTMLElement) => c.querySelector('[aria-live]')?.textContent;
const paths = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('.jc-series path')).map((p) => p.getAttribute('d'));

/** Screen position of a node, laid out as the chart does (default options). */
const nodeAt = (index: number) => {
  const pairs = links.slice(0, 6).map((l) => ({
    source: nodes.findIndex((n) => n.id === l.source),
    target: nodes.findIndex((n) => n.id === l.target),
    weight: 1,
  }));
  const radii = nodes.map(() => 6);
  const layout = forceLayout(nodes.length, pairs, { radii: radii.map((r) => r + 2) });
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  layout.x.forEach((x, i) => {
    const y = layout.y[i] as number;
    x0 = Math.min(x0, x - 6);
    x1 = Math.max(x1, x + 6);
    y0 = Math.min(y0, y - 6);
    y1 = Math.max(y1, y + 6);
  });
  const m = buildNetworkModel({
    width: 600,
    height: 420,
    x: layout.x,
    y: layout.y,
    extent: [x0, y0, x1, y1],
    names: nodes.map((n) => n.name),
    groups: [0, 0, 1, 1, 1, 2],
    colors: ['a', 'b', 'c'],
    radii,
    links: pairs,
  });
  const d = m.nodes[index]!;
  return { clientX: d.x, clientY: d.y };
};

describe('NetworkChart', () => {
  it('lays out nodes deterministically with a group legend and a data table', () => {
    const a = render(<NetworkChart nodes={nodes} links={links} width={600} animation={false} />);
    const first = paths(a.container);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['Design', 'Code', 'Ops']),
    );
    const rows = Array.from(a.container.querySelectorAll('table tbody tr')).map(
      (r) => r.textContent,
    );
    // Name, group, connections (the link to a missing node is ignored).
    expect(rows).toEqual([
      'AnaDesign1',
      'BenDesign2',
      'CaiCode3',
      'DanCode2',
      'EvaCode3',
      'FoxOps1',
    ]);
    expect(Array.from(a.container.querySelectorAll('.jc-label')).map((t) => t.textContent)).toEqual(
      expect.arrayContaining(['Ana', 'Fox']),
    );
    a.unmount();
    const b = render(<NetworkChart nodes={nodes} links={links} width={600} animation={false} />);
    expect(paths(b.container)).toEqual(first);
  });

  it('shows a node tooltip on hover and hides a group from the legend', async () => {
    const onHover = vi.fn();
    const { container } = render(
      <NetworkChart nodes={nodes} links={links} width={600} animation={false} onHover={onHover} />,
    );
    fireEvent.pointerMove(surface(container), { ...nodeAt(2), pointerType: 'mouse' });
    await frame();
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.dataset.visible).toBe('true');
    expect(tip.textContent).toContain('Code › Cai');
    expect(tip.textContent).toContain('Connections3');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'node', id: 'cai', value: 3 }),
    );
    fireEvent.click(screen.getByRole('button', { name: /^Ops/ }));
    expect(container.querySelectorAll('table tbody tr')).toHaveLength(5);
  });

  it('moves between nodes with the arrow keys', () => {
    const onClick = vi.fn();
    const { container } = render(
      <NetworkChart nodes={nodes} links={links} width={600} animation={false} onClick={onClick} />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'Home' });
    expect(live(container)).toContain('Ana');
    const seen = new Set([live(container)]);
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      fireEvent.keyDown(img, { key });
      seen.add(live(container));
    }
    expect(seen.size).toBeGreaterThan(1);
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ type: 'node' }));
  });

  it('drags a node (without a click) and zooms with Ctrl + wheel', () => {
    const onClick = vi.fn();
    const { container } = render(
      <NetworkChart nodes={nodes} links={links} width={600} animation={false} onClick={onClick} />,
    );
    const before = paths(container);
    const from = nodeAt(5);
    const base = { pointerId: 1, pointerType: 'mouse', button: 0 };
    const svg = surface(container);
    fireEvent.pointerDown(svg, { ...base, ...from });
    fireEvent.pointerMove(svg, { ...base, clientX: from.clientX + 30, clientY: from.clientY + 20 });
    fireEvent.pointerMove(svg, { ...base, clientX: 40, clientY: 40 });
    fireEvent.pointerUp(svg, { ...base, clientX: 40, clientY: 40 });
    fireEvent.click(svg, { clientX: 40, clientY: 40 });
    expect(onClick).not.toHaveBeenCalled();
    expect(paths(container)).not.toEqual(before);

    const e = new WheelEvent('wheel', {
      clientX: 300,
      clientY: 200,
      deltaY: -300,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      svg.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(screen.queryByRole('button', { name: 'Reset zoom' })).toBeNull();
  });

  it('sizes nodes by value and shows the empty state', () => {
    const { container, unmount } = render(
      <NetworkChart
        nodes={nodes.map((n, i) => ({ ...n, value: i + 1 }))}
        links={links.map((l, i) => ({ ...l, value: i + 1 }))}
        width={600}
        animation={false}
      />,
    );
    expect(
      Array.from(container.querySelectorAll('table thead th')).map((t) => t.textContent),
    ).toEqual(['Category', 'Series', 'Connections', 'Value']);
    unmount();
    render(<NetworkChart nodes={[]} links={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No data');
  });
});
