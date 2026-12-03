import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScatterChart } from '../scatter/ScatterChart';
import { LineChart, StackedAreaChart } from './charts';

// The charts animate their parameters (domains, series presence, values) frame by frame:
// these tests drive the frames with fake timers and compare with charts drawn without motion.

const motion = { initial: false, duration: 200 } as const;
const days = Array.from({ length: 12 }, (_, i) => ({
  x: i,
  students: i < 6 ? 90 + i : 10 + i,
  teachers: 5 + i,
}));
const series = [
  { key: 'students' as const, label: 'Students' },
  { key: 'teachers' as const, label: 'Teachers' },
];

const leftTicks = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('.jc-axis[data-position="left"] text')).map((t) => ({
    label: t.textContent,
    y: Number(t.getAttribute('y')),
    opacity: t.getAttribute('opacity'),
  }));
const bottomTicks = (c: HTMLElement) =>
  Array.from(c.querySelectorAll('.jc-axis[data-position="bottom"] text')).map((t) => ({
    label: t.textContent,
    x: Number(t.getAttribute('x')),
    opacity: t.getAttribute('opacity'),
  }));
const staticLayer = (c: HTMLElement) => c.querySelector('svg.jc-static')?.innerHTML ?? '';
/** Runs animation frames for `ms` (one act per frame: React renders between frames). */
const frames = (ms: number) => {
  for (let t = 0; t < ms; t += 16)
    act(() => {
      vi.advanceTimersByTime(16);
    });
};

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
      'performance',
    ],
  });
});
afterEach(() => vi.useRealTimers());

describe('cartesian motion', () => {
  const chart = (domain: readonly [number, number] | null, animation: object | false) => (
    <LineChart
      id="m"
      data={days}
      xKey="x"
      series={series}
      width={600}
      zoom
      xDomain={domain}
      animation={animation}
    />
  );
  // Zoomed into the second half, where the values are much lower (the window also draws the
  // point just outside each edge, so it starts at 7).
  const late = [7, 11] as const;

  it('animates a domain set from outside on both axes, ticks flowing with the scale', () => {
    const { container, rerender } = render(chart(null, motion));
    const before = leftTicks(container);
    const beforeX = bottomTicks(container);

    rerender(chart(late, motion));
    const target = render(chart(late, false)).container;
    const settledTicks = leftTicks(target);
    expect(before.map((t) => t.label)).not.toEqual(settledTicks.map((t) => t.label));
    // The first frame still shows the old view: nothing jumps.
    expect(leftTicks(container)).toEqual(before);
    expect(bottomTicks(container)).toEqual(beforeX);

    // Mid-way the old ticks fade out and the new ones fade in, all on the moving scale.
    frames(80);
    const mid = leftTicks(container);
    expect(mid.map((t) => t.label)).toEqual(expect.arrayContaining(['10', '20']));
    expect(mid.some((t) => t.opacity !== null && Number(t.opacity) < 1)).toBe(true);
    const twenty = mid.find((t) => t.label === '20')!;
    expect(twenty.y).toBeLessThan(before.find((t) => t.label === '20')!.y);
    expect(twenty.y).toBeGreaterThan(settledTicks.find((t) => t.label === '20')!.y);

    frames(500);
    expect(leftTicks(container)).toEqual(settledTicks);
    expect(bottomTicks(container)).toEqual(bottomTicks(target));
    expect(staticLayer(container)).toBe(staticLayer(target));
  });

  it('pans with the pointer at once while the value axis catches up', () => {
    function Pannable() {
      const [domain, setDomain] = useState<readonly [number, number] | null>([0, 4]);
      return (
        <LineChart
          id="m"
          data={days}
          xKey="x"
          series={series}
          width={600}
          zoom
          xDomain={domain}
          onXDomainChange={setDomain}
          animation={motion}
        />
      );
    }
    const { container } = render(<Pannable />);
    frames(300);
    const before = leftTicks(container);
    const el = container.querySelector('svg.jc-surface') as SVGSVGElement;
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, clientY: 150 };
    // Drag left, one step per frame, past the end of the data: the view pans to [7, 11].
    fireEvent.pointerDown(el, { ...pointer, clientX: 500 });
    for (let x = 440; x >= -600; x -= 60) {
      fireEvent.pointerMove(el, { ...pointer, clientX: x });
      frames(16);
    }
    fireEvent.pointerMove(el, { ...pointer, clientX: -600 });

    // x follows the pointer: every label is where the settled chart has it (give or take the
    // plot edge, which glides while the value labels get narrower)…
    const target = render(chart(late, false)).container;
    const settledX = new Map(bottomTicks(target).map((t) => [t.label, t.x]));
    const shown = bottomTicks(container);
    expect(shown.length).toBeGreaterThan(1);
    for (const t of shown)
      expect(Math.abs(t.x - (settledX.get(t.label) ?? Number.NaN))).toBeLessThan(3);
    // …while the value axis is still on its way.
    expect(leftTicks(container)).not.toEqual(leftTicks(target));
    expect(leftTicks(container)).not.toEqual(before);

    frames(500);
    fireEvent.pointerUp(el, { ...pointer, clientX: -600 });
    expect(leftTicks(container)).toEqual(leftTicks(target));
    expect(staticLayer(container)).toBe(staticLayer(target));
  });

  it('fades a hidden series out while the value axis rescales, then removes it', () => {
    const { container } = render(
      <LineChart data={days} xKey="x" series={series} width={600} animation={motion} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Students' }));
    // Still drawn, fading.
    const fading = container.querySelector('svg.jc-static [data-jc-series="0"] path');
    expect(fading).not.toBeNull();
    frames(16);
    frames(100);
    const mid = container.querySelector<SVGPathElement>('svg.jc-static [data-jc-series="0"] path');
    const opacity = Number(mid?.style.opacity);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);

    frames(500);
    expect(container.querySelector('svg.jc-static [data-jc-series="0"]')).toBeNull();
    const settled = render(
      <LineChart
        data={days}
        xKey="x"
        series={series}
        width={600}
        defaultHiddenSeries={['students']}
        animation={false}
      />,
    ).container;
    expect(leftTicks(container)).toEqual(leftTicks(settled));
  });

  it('moves values point by point after a data change and settles on the new data', () => {
    const window = (start: number) =>
      Array.from({ length: 10 }, (_, i) => ({
        x: start + i,
        students: 10 + ((start + i) % 4) * 5,
        teachers: 3,
      }));
    const chart = (data: ReturnType<typeof window>, animation: object | false) => (
      <StackedAreaChart
        id="s"
        data={data}
        xKey="x"
        series={series}
        width={600}
        animation={animation}
      />
    );
    const { container, rerender } = render(chart(window(0), motion));
    rerender(chart(window(1), motion));
    frames(16);
    frames(60);
    const target = render(chart(window(1), false)).container;
    expect(staticLayer(container)).not.toBe(staticLayer(target));
    frames(500);
    expect(staticLayer(container)).toBe(staticLayer(target));
  });

  it('ends the tick fades after a drag, when the frame itself no longer changes', () => {
    // Flat data: the drag moves x at once and the value axis stays, so only ticks fade.
    const flat = Array.from({ length: 40 }, (_, i) => ({ x: i, students: 5, teachers: 5 }));
    function Pannable() {
      const [domain, setDomain] = useState<readonly [number, number] | null>([0, 10]);
      return (
        <LineChart
          id="f"
          data={flat}
          xKey="x"
          series={series}
          width={600}
          zoom
          xDomain={domain}
          onXDomainChange={setDomain}
          animation={motion}
        />
      );
    }
    const { container } = render(<Pannable />);
    frames(300);
    const el = container.querySelector('svg.jc-surface') as SVGSVGElement;
    const pointer = { pointerId: 1, pointerType: 'mouse', button: 0, clientY: 150 };
    fireEvent.pointerDown(el, { ...pointer, clientX: 500 });
    fireEvent.pointerMove(el, { ...pointer, clientX: 300 });
    fireEvent.pointerUp(el, { ...pointer, clientX: 300 });
    frames(500);
    const faded = container.querySelectorAll('.jc-axis text[opacity], .jc-grid line[opacity]');
    expect(faded.length).toBe(0);
  });

  it('jumps to the target when animation is turned off mid-flight', () => {
    // Values, domains, ticks and the label column all stop where the chart settles.
    const data = (k: number) => days.map((d) => ({ ...d, students: d.students * k }));
    const chart = (k: number, animation: object | false) => (
      <LineChart id="j" data={data(k)} xKey="x" series={series} width={600} animation={animation} />
    );
    const { container, rerender } = render(chart(1, motion));
    rerender(chart(100, motion));
    frames(48);
    const target = render(chart(100, false)).container;
    expect(staticLayer(container)).not.toBe(staticLayer(target));
    rerender(chart(100, false));
    expect(staticLayer(container)).toBe(staticLayer(target));
    expect(leftTicks(container)).toEqual(leftTicks(target));
    // At most the frame already requested runs; nothing moves after it.
    frames(16);
    expect(vi.getTimerCount()).toBe(0);
    expect(staticLayer(container)).toBe(staticLayer(target));
  });

  it('schedules no frames once settled', () => {
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame');
    render(<LineChart data={days} xKey="x" series={series} width={600} animation={motion} />);
    frames(500);
    raf.mockClear();
    frames(500);
    expect(raf).not.toHaveBeenCalled();
  });

  it('draws a scatter zoom at once instead of morphing the points', () => {
    const points = Array.from({ length: 20 }, (_, i) => ({ x: i, y: (i * 7) % 13 }));
    const scatter = (domain: readonly [number, number] | null, animation: object | false) => (
      <ScatterChart
        id="p"
        data={points}
        xKey="x"
        yKey="y"
        width={600}
        zoom
        xDomain={domain}
        animation={animation}
      />
    );
    const { container, rerender } = render(scatter(null, motion));
    rerender(scatter([5, 10], motion));
    const target = render(scatter([5, 10], false)).container;
    expect(staticLayer(container)).toBe(staticLayer(target));
  });
});
