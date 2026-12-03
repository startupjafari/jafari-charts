import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChartReferenceLine } from '../../components/ChartReference';
import { GanttChart, TimelineChart } from './TimelineChart';

const plan = [
  { task: 'Research', team: 'Product', start: '2026-03-02', end: '2026-03-06', done: 1 },
  {
    task: 'Design',
    team: 'Product',
    start: '2026-03-05',
    end: '2026-03-12',
    done: 0.5,
    after: 'Research',
  },
  {
    task: 'Build',
    team: 'Engineering',
    start: '2026-03-12',
    end: '2026-03-26',
    done: 0,
    after: ['Design'],
  },
  { task: 'Launch', team: 'Engineering', start: '2026-03-27', after: 'Build' },
];

const bookings = [
  { room: 'A', guest: 'Ann', from: '2026-03-02T09:00', to: '2026-03-02T11:00' },
  { room: 'A', guest: 'Ben', from: '2026-03-02T10:00', to: '2026-03-02T12:00' },
  { room: 'B', guest: 'Cid', from: '2026-03-02T09:30', to: '2026-03-02T10:30' },
];

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;

describe('GanttChart', () => {
  it('draws one row per task with progress, a milestone and dependency arrows', () => {
    const { container } = render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        progressKey="done"
        dependenciesKey="after"
        groupKey="team"
        animation={false}
        title="Release plan"
      />,
    );
    const img = screen.getByRole('img', { name: /Release plan/ });
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Gantt chart with 2 series and 4 data points/);
    // Lane labels on the left, in data order.
    const labels = [...container.querySelectorAll('.jc-axis text')].map((t) => t.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Research', 'Design', 'Build', 'Launch']));
    // Legend of the groups.
    expect(screen.getByRole('button', { name: /^Product/ })).toBeTruthy();
    expect(container.querySelector('table thead')?.textContent).toBe(
      'TaskSeriesStartEndDurationProgressDepends on',
    );
    const rows = [...container.querySelectorAll('table tbody tr')].map((r) => r.textContent);
    expect(rows[1]).toBe('DesignProductMar 5, 2026Mar 12, 20267 days50%Research');
    expect(rows[3]).toBe('LaunchEngineeringMar 27, 2026Mar 27, 2026——Build');
    // Arrows: one polyline batch plus a head per dependency.
    const paths = [...container.querySelectorAll('.jc-series path')];
    expect(paths.length).toBeGreaterThan(3);
  });

  it('shows a task tooltip and moves through tasks with the keyboard', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        progressKey="done"
        dependenciesKey="after"
        animation={false}
        onClick={onClick}
      />,
    );
    const img = screen.getByRole('img');
    const live = container.querySelector('[aria-live]') as HTMLElement;
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live.textContent).toMatch(/^Research/);
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live.textContent).toMatch(/^Design/);
    fireEvent.keyDown(img, { key: 'End' });
    expect(live.textContent).toMatch(/^Launch/);
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({ index: 3, datum: plan[3], lane: 'Launch', group: null }),
    );
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    fireEvent.keyDown(img, { key: 'Home' });
    await frame();
    expect(tip.textContent).toContain('Research');
    expect(tip.textContent).toContain('Duration4 days');
    expect(tip.textContent).toContain('Progress100%');
  });

  it('hovers a bar with the pointer', async () => {
    const onHover = vi.fn();
    const { container } = render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        width={600}
        height={240}
        animation={false}
        onHover={onHover}
      />,
    );
    // Along Build's row (its lane label gives the y), the pointer finds Build and only Build.
    const label = [...container.querySelectorAll('.jc-axis text')].find(
      (t) => t.textContent === 'Build',
    ) as SVGTextElement;
    const y = Number(label.getAttribute('y'));
    const hits = new Set<number>();
    for (let x = 80; x <= 590; x += 10) {
      fireEvent.pointerMove(surface(container), { clientX: x, clientY: y, pointerType: 'mouse' });
      await frame();
      const e = onHover.mock.calls.at(-1)?.[0] as { index: number } | null;
      if (e) hits.add(e.index);
    }
    expect([...hits]).toEqual([2]);
  });

  it('hides a group from the legend', () => {
    const { container } = render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        groupKey="team"
        animation={false}
      />,
    );
    const before = container.querySelectorAll('.jc-series').length;
    fireEvent.click(screen.getByRole('button', { name: /^Engineering/ }));
    expect(container.querySelectorAll('.jc-series').length).toBeLessThan(before);
  });

  it('zooms the time axis with the keyboard and resets', () => {
    const onDomain = vi.fn();
    render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        zoom
        animation={false}
        onXDomainChange={onDomain}
      />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: '+' });
    const d = onDomain.mock.calls.at(-1)?.[0] as [number, number];
    expect(d[1] - d[0]).toBeLessThan(Date.UTC(2026, 2, 28) - Date.UTC(2026, 2, 1));
    fireEvent.keyDown(img, { key: '0' });
    expect(onDomain).toHaveBeenLastCalledWith(null);
  });

  it('shows the empty state without tasks', () => {
    render(<GanttChart data={plan.slice(0, 0)} startKey="start" animation={false} />);
    expect(screen.getByText('No data')).toBeTruthy();
  });
});

describe('GanttChart primitives', () => {
  it('draws a reference line on the time axis (`y`, as in horizontal bar charts)', () => {
    const { container } = render(
      <GanttChart
        data={plan}
        labelKey="task"
        startKey="start"
        endKey="end"
        width={600}
        animation={false}
      >
        <ChartReferenceLine y={Date.parse('2026-03-12')} label="Today" />
      </GanttChart>,
    );
    const line = container.querySelector('.jc-ref-line') as SVGLineElement;
    expect(line.getAttribute('x1')).toBe(line.getAttribute('x2'));
    const x = Number(line.getAttribute('x1'));
    expect(x).toBeGreaterThan(200);
    expect(x).toBeLessThan(560);
  });
});

describe('TimelineChart', () => {
  it('shares lanes and stacks overlapping items inside them', () => {
    const { container } = render(
      <TimelineChart
        data={bookings}
        startKey="from"
        endKey="to"
        laneKey="room"
        labelKey="guest"
        animation={false}
        locale="ru"
      />,
    );
    const img = screen.getByRole('img');
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Временная шкала/);
    expect(container.querySelector('table thead')?.textContent).toBe(
      'ЗадачаКатегорияНачалоКонецДлительность',
    );
    const labels = [...container.querySelectorAll('.jc-axis text')].map((t) => t.textContent);
    expect(labels).toEqual(expect.arrayContaining(['A', 'B']));
    expect(labels).not.toContain('Ann');
  });
});
