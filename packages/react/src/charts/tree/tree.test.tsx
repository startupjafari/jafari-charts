import { buildTreeModel } from '@startupjafari/charts-core/internal';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fromNodes } from '../treemap/hierarchy';
import type { TreeDatum } from './TreeChart';
import { TreeChart } from './TreeChart';

const org: TreeDatum = {
  name: 'CEO',
  children: [
    {
      name: 'CTO',
      children: [
        { name: 'Web', value: 12 },
        { name: 'Mobile', value: 8 },
        { name: 'Data', value: 5 },
      ],
    },
    { name: 'CFO', children: [{ name: 'Accounting', value: 6 }] },
    { name: 'COO', value: 3 },
  ],
};

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const live = (c: HTMLElement) => c.querySelector('[aria-live]')?.textContent;
const labels = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('.jc-label')).map((t) => t.textContent);
/** Node position as the chart lays it out. */
const nodeAt = (name: string, collapsed: string[] = []) => {
  const m = buildTreeModel({
    width: 600,
    height: 380,
    data: fromNodes(org as never),
    collapsed: new Set(collapsed),
    orientation: 'horizontal',
    color: 'red',
    labels: true,
  });
  const n = m.nodes.find((d) => d.name === name);
  if (!n) throw new Error(`no node ${name}`);
  return { clientX: n.x, clientY: n.y };
};

describe('TreeChart', () => {
  it('draws nodes, links and labels with a data table of every node', () => {
    const { container } = render(<TreeChart data={org} width={600} animation={false} />);
    expect(labels(container)).toEqual(
      expect.arrayContaining(['CEO', 'CTO', 'Web', 'Accounting', 'COO']),
    );
    const rows = Array.from(container.querySelectorAll('table tbody tr')).map((r) => r.textContent);
    expect(rows).toHaveLength(8);
    expect(rows[0]).toBe('CEO34');
    expect(rows).toContain('CEO › CTO › Web12');
  });

  it('collapses and expands a parent on click, announcing the change', () => {
    const onCollapsed = vi.fn();
    const { container } = render(
      <TreeChart data={org} width={600} animation={false} onCollapsedChange={onCollapsed} />,
    );
    fireEvent.click(surface(container), nodeAt('CTO'));
    expect(onCollapsed).toHaveBeenLastCalledWith(['CTO']);
    expect(labels(container)).not.toContain('Web');
    expect(labels(container)).toContain('CTO (+3)');
    expect(live(container)).toBe('CTO: collapsed');
    // The data table still lists the hidden nodes.
    expect(container.querySelectorAll('table tbody tr')).toHaveLength(8);
    fireEvent.click(surface(container), nodeAt('CTO', ['CTO']));
    expect(onCollapsed).toHaveBeenLastCalledWith([]);
    expect(labels(container)).toContain('Web');
  });

  it('starts collapsed below a depth and follows a controlled list', () => {
    const { container, rerender } = render(
      <TreeChart data={org} width={600} animation={false} defaultCollapsedDepth={1} />,
    );
    expect(labels(container)).not.toContain('Web');
    expect(labels(container)).not.toContain('Accounting');
    rerender(<TreeChart data={org} width={600} animation={false} collapsed={['CFO']} />);
    expect(labels(container)).toContain('Web');
    expect(labels(container)).not.toContain('Accounting');
  });

  it('moves along the tree with the keyboard and shows a tooltip on hover', async () => {
    const onHover = vi.fn();
    const { container } = render(
      <TreeChart data={org} width={600} animation={false} onHover={onHover} />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'Home' });
    expect(live(container)).toContain('CEO');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toContain('CTO');
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live(container)).toContain('CFO');
    fireEvent.keyDown(img, { key: 'ArrowLeft' });
    expect(live(container)).toContain('CEO');
    fireEvent.keyDown(img, { key: 'Escape' });

    fireEvent.pointerMove(surface(container), { ...nodeAt('Mobile'), pointerType: 'mouse' });
    await frame();
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.dataset.visible).toBe('true');
    expect(tip.textContent).toContain('CEO › CTO');
    expect(tip.textContent).toContain('Mobile8');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Mobile', key: 'CTO/Mobile', depth: 2, leaf: true }),
    );
  });

  it('lays out vertical and radial trees and handles empty data', () => {
    for (const orientation of ['vertical', 'radial'] as const) {
      const { container, unmount } = render(
        <TreeChart
          data={org}
          orientation={orientation}
          link="step"
          width={600}
          animation={false}
        />,
      );
      expect(labels(container).some((t) => t?.startsWith('Acc'))).toBe(true);
      unmount();
    }
    render(<TreeChart data={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No data');
  });
});
