import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BarChart } from '../cartesian/charts';
import { PieChart } from '../polar/PieChart';
import { DrillDown, type DrillDownLevel } from './DrillDown';

interface Unit {
  name: string;
  value: number;
  children?: Unit[];
}

const university: Unit[] = [
  {
    name: 'Engineering',
    value: 60,
    children: [
      {
        name: 'CS',
        value: 40,
        children: [
          { name: 'CS-21', value: 25 },
          { name: 'CS-22', value: 15 },
        ],
      },
      { name: 'EE', value: 20, children: [] },
    ],
  },
  { name: 'Law', value: 30 },
];

/** A level drawn as buttons: clicking one goes through `drill.onClick` like a chart would. */
function Buttons({ level }: { level: DrillDownLevel<Unit> }) {
  return (
    <ul data-testid={`level-${level.depth}`}>
      {level.drill.loading ? <li>loading</li> : null}
      {level.drill.error ? (
        <li>
          <button type="button" onClick={level.drill.onRetry}>
            retry
          </button>
        </li>
      ) : null}
      {level.items.map((item) => (
        <li key={item.name}>
          <button type="button" onClick={() => level.drill.onClick({ datum: item })}>
            {item.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

const crumbs = () =>
  within(screen.getByRole('navigation'))
    .getAllByRole('listitem')
    .map((li) => li.textContent?.replace('›', '').trim());

describe('DrillDown', () => {
  it('drills into nested children and back up through the breadcrumbs', () => {
    const onPathChange = vi.fn();
    const onLeafClick = vi.fn();
    render(
      <DrillDown
        data={university}
        onPathChange={onPathChange}
        onLeafClick={onLeafClick}
        render={(level) => <Buttons level={level} />}
      />,
    );
    expect(crumbs()).toEqual(['All']);
    expect(screen.queryByRole('button', { name: /Back/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
    expect(onPathChange).toHaveBeenLastCalledWith(['Engineering']);
    expect(screen.getByTestId('level-1')).toBeTruthy();
    expect(crumbs()).toEqual(['All', 'Engineering']);
    expect(document.querySelector('[aria-live]')?.textContent).toBe('Engineering: 2 items');

    fireEvent.click(screen.getByRole('button', { name: 'CS' }));
    expect(crumbs()).toEqual(['All', 'Engineering', 'CS']);
    expect(screen.getByRole('button', { name: 'CS-21' })).toBeTruthy();

    // Leaves (and items with an empty children array) do not drill.
    fireEvent.click(screen.getByRole('button', { name: 'CS-21' }));
    expect(onLeafClick).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'CS-21' }),
      expect.arrayContaining([expect.objectContaining({ name: 'CS' })]),
    );
    expect(crumbs()).toEqual(['All', 'Engineering', 'CS']);

    // Breadcrumb to the top.
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(onPathChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByTestId('level-0')).toBeTruthy();
  });

  it('goes back with the back button and Backspace', () => {
    render(
      <DrillDown
        data={university}
        defaultPath={['Engineering', 'CS']}
        render={(level) => <Buttons level={level} />}
      />,
    );
    expect(screen.getByTestId('level-2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    expect(screen.getByTestId('level-1')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('button', { name: 'CS' }), { key: 'Backspace' });
    expect(screen.getByTestId('level-0')).toBeTruthy();
    // Nothing above the top.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Law' }), { key: 'Backspace' });
    expect(screen.getByTestId('level-0')).toBeTruthy();
  });

  it('follows a controlled path and stops at ids that do not match', () => {
    function Controlled() {
      const [path, setPath] = useState<string[]>(['Engineering', 'Nope', 'CS-21']);
      return (
        <>
          <output data-testid="path">{path.join('/')}</output>
          <DrillDown
            data={university}
            path={path}
            onPathChange={setPath}
            render={(level) => <Buttons level={level} />}
          />
        </>
      );
    }
    render(<Controlled />);
    expect(crumbs()).toEqual(['All', 'Engineering']);
    fireEvent.click(screen.getByRole('button', { name: 'CS' }));
    expect(screen.getByTestId('path').textContent).toBe('Engineering/CS');
    expect(crumbs()).toEqual(['All', 'Engineering', 'CS']);
  });

  it('keeps the level when a controlled path ignores the navigation', () => {
    render(<DrillDown data={university} path={[]} render={(level) => <Buttons level={level} />} />);
    fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
    expect(screen.getByTestId('level-0')).toBeTruthy();
  });

  it('loads children on demand, with loading and error states and a retry', async () => {
    let fail = true;
    const loadChildren = vi.fn(async (item: Unit) => {
      if (fail) throw new Error('offline');
      return [{ name: `${item.name} A`, value: 1 }];
    });
    render(
      <DrillDown
        data={[
          { name: 'Remote', value: 1 },
          { name: 'Leaf', value: 1 },
        ]}
        loadChildren={loadChildren}
        isLeaf={(item) => item.name === 'Leaf'}
        render={(level) => <Buttons level={level} />}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Leaf' }));
    expect(loadChildren).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remote' }));
    expect(screen.getByText('loading')).toBeTruthy();
    expect(document.querySelector('[aria-live]')?.textContent).toBe('Loading…');
    expect(await screen.findByRole('button', { name: 'retry' })).toBeTruthy();
    expect(loadChildren).toHaveBeenCalledTimes(1);

    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(await screen.findByRole('button', { name: 'Remote A' })).toBeTruthy();
    expect(loadChildren).toHaveBeenCalledTimes(2);

    // Loaded once: back up and in again without another request.
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Remote' }));
    expect(screen.getByRole('button', { name: 'Remote A' })).toBeTruthy();
    expect(loadChildren).toHaveBeenCalledTimes(2);
  });

  it('switches chart types between levels, driven by the keyboard', async () => {
    render(
      <DrillDown
        data={university}
        locale="ru"
        animation={false}
        render={({ items, depth, drill }) =>
          depth === 0 ? (
            <PieChart
              data={items}
              labelKey="name"
              valueKey="value"
              width={300}
              animation={false}
              {...drill}
            />
          ) : (
            <BarChart
              data={items}
              xKey="name"
              yKey="value"
              width={300}
              animation={false}
              {...drill}
            />
          )
        }
      />,
    );
    const pie = screen.getByRole('img');
    act(() => pie.focus());
    fireEvent.keyDown(pie, { key: 'ArrowRight' });
    fireEvent.keyDown(pie, { key: 'Enter' });
    expect(crumbs()).toEqual(['Все', 'Engineering']);
    expect(screen.getByRole('button', { name: /Назад/ })).toBeTruthy();
    // The new chart (bars) takes the focus, so the keyboard user stays in the chart.
    const bars = screen.getByRole('img');
    expect(bars).not.toBe(pie);
    expect(document.activeElement).toBe(bars);
    expect(document.querySelector('.jc-drilldown > [aria-live]')?.textContent).toBe(
      'Engineering: 2 элемента',
    );
    fireEvent.keyDown(bars, { key: 'Backspace' });
    expect(crumbs()).toEqual(['Все']);
  });
});
