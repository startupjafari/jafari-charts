import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
    // The top level is announced too once the user has moved (not on the first render).
    expect(document.querySelector('.jc-drilldown > [aria-live]')?.textContent).toBe('All: 2 items');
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

  it('takes its strings from messages', () => {
    render(
      <DrillDown
        data={university}
        defaultPath={['Engineering']}
        messages={{ all: 'Campus', back: 'Up', drilldown: 'Units' }}
        render={(level) => <Buttons level={level} />}
      />,
    );
    expect(crumbs()).toEqual(['Campus', 'Engineering']);
    expect(screen.getByRole('navigation', { name: 'Units' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Up/ })).toBeTruthy();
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

  it('hands the keyboard focus to a level whose children load first', async () => {
    render(
      <DrillDown
        data={[
          { name: 'Remote', value: 1 },
          { name: 'Local', value: 2 },
        ]}
        loadChildren={async (item: Unit) => [
          { name: `${item.name} A`, value: 1 },
          { name: `${item.name} B`, value: 2 },
        ]}
        animation={false}
        render={({ items, drill }) => (
          <PieChart
            data={items}
            labelKey="name"
            valueKey="value"
            width={300}
            animation={false}
            {...drill}
          />
        )}
      />,
    );
    const pie = screen.getByRole('img');
    act(() => pie.focus());
    fireEvent.keyDown(pie, { key: 'ArrowRight' });
    fireEvent.keyDown(pie, { key: 'Enter' });
    // Loading: nothing in the level takes the focus yet.
    expect(crumbs()).toEqual(['All', 'Remote']);
    expect(await screen.findByText('Remote: 2 items')).toBeTruthy();
    // Loaded: the new chart has it, so the keyboard user stays in the chart.
    const loaded = screen.getByRole('img');
    expect(loaded).not.toBe(pie);
    expect(document.activeElement).toBe(loaded);
  });
});

describe('DrillDown morph', () => {
  /** Frames run by hand; `animate` is a stub (jsdom has no Web Animations). */
  function stubMotion() {
    const frames = new Map<number, FrameRequestCallback>();
    let id = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frames.set(++id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (n: number) => frames.delete(n));
    const animate = vi.fn(() => ({ cancel: () => {}, onfinish: null }) as unknown as Animation);
    Element.prototype.animate = animate as unknown as Element['animate'];
    const run = (time: number) =>
      act(() => {
        const due = [...frames.values()];
        frames.clear();
        for (const cb of due) cb(time);
      });
    return {
      animate,
      /** Runs frames at `from`, then well past the end of the morph. */
      finish: () => {
        run(1000);
        run(1100);
        run(5000);
      },
      restore: () => {
        vi.unstubAllGlobals();
        delete (Element.prototype as Partial<Element>).animate;
      },
    };
  }

  const charts = (transition?: 'morph' | 'zoom') => (
    <DrillDown
      data={university}
      transition={transition}
      render={({ items, depth, drill }) =>
        depth === 0 ? (
          <PieChart data={items} labelKey="name" valueKey="value" width={300} {...drill} />
        ) : (
          <BarChart data={items} xKey="name" yKey="value" width={300} {...drill} />
        )
      }
    />
  );
  const level = () => document.querySelector<HTMLElement>('[data-jc-depth]')!;
  const overlayPaths = () => document.querySelectorAll('.jc-morph path').length;

  it('cuts the clicked slice into the bars of the next level and back', () => {
    const motion = stubMotion();
    try {
      render(charts());
      const pie = screen.getByRole('img');
      act(() => pie.focus());
      fireEvent.keyDown(pie, { key: 'ArrowRight' });
      fireEvent.keyDown(pie, { key: 'Enter' });
      expect(crumbs()).toEqual(['All', 'Engineering']);
      // The overlay draws two pieces (one per bar) and the other slice fading out; the
      // chart's own marks stay hidden until the pieces land.
      expect(level().hasAttribute('data-jc-morph')).toBe(true);
      expect(overlayPaths()).toBe(3);
      motion.finish();
      expect(level().hasAttribute('data-jc-morph')).toBe(false);
      expect(overlayPaths()).toBe(0);

      // Up: the bars gather back into the slice they came from.
      fireEvent.keyDown(screen.getByRole('img'), { key: 'Backspace' });
      expect(crumbs()).toEqual(['All']);
      expect(level().hasAttribute('data-jc-morph')).toBe(true);
      expect(overlayPaths()).toBe(3);
      motion.finish();
      expect(overlayPaths()).toBe(0);
    } finally {
      motion.restore();
    }
  });

  it('zooms instead with transition="zoom" and for levels drawn without a chart', () => {
    const motion = stubMotion();
    try {
      render(charts('zoom'));
      const pie = screen.getByRole('img');
      act(() => pie.focus());
      fireEvent.keyDown(pie, { key: 'ArrowRight' });
      fireEvent.keyDown(pie, { key: 'Enter' });
      expect(crumbs()).toEqual(['All', 'Engineering']);
      expect(level().hasAttribute('data-jc-morph')).toBe(false);
      expect(overlayPaths()).toBe(0);
      expect(motion.animate).toHaveBeenCalled();
      cleanup();

      render(<DrillDown data={university} render={(l) => <Buttons level={l} />} />);
      fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
      expect(level().hasAttribute('data-jc-morph')).toBe(false);
      expect(overlayPaths()).toBe(0);
    } finally {
      motion.restore();
    }
  });
});

describe('DrillDown animation options', () => {
  it('treats duration 0 as no transition', () => {
    const animate = vi.fn(() => ({ cancel: () => {}, onfinish: null }) as unknown as Animation);
    Element.prototype.animate = animate as unknown as Element['animate'];
    try {
      render(
        <DrillDown
          data={university}
          animation={{ duration: 0 }}
          render={(l) => <Buttons level={l} />}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Engineering' }));
      expect(crumbs()).toEqual(['All', 'Engineering']);
      expect(animate).not.toHaveBeenCalled();
      expect(document.querySelector('.jc-drilldown [aria-hidden="true"]')?.childElementCount).toBe(
        0,
      );
    } finally {
      delete (Element.prototype as Partial<Element>).animate;
    }
  });
});
