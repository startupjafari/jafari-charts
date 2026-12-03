import { describe, expect, it } from 'vitest';
import type { AxisTick } from '../layout/axis';
import { createTickFlow } from '../layout/tick-flow';
import { carryCategories, carryValues } from '../data/morph';
import { cubicOut, linear } from './easing';
import { createDomainMotion, createMotion } from './motion';

const timing = { duration: 100, easing: linear };

describe('motion', () => {
  it('jumps without timing and animates with it, starting at the next stamp', () => {
    const m = createMotion(0);
    m.set(10, null);
    expect(m.value(0)).toBe(10);
    expect(m.moving(0)).toBe(false);

    m.set(20, timing);
    expect(m.target).toBe(20);
    // Not stamped yet: the motion has not started, whatever the clock says.
    expect(m.value(5000)).toBe(10);
    expect(m.moving(5000)).toBe(true);
    m.stamp(1000);
    expect(m.value(1000)).toBe(10);
    expect(m.value(1050)).toBeCloseTo(15);
    expect(m.value(1100)).toBe(20);
    expect(m.moving(1100)).toBe(false);
  });

  it('redirects without a jump and keeps the momentum of the running motion', () => {
    const eased = { duration: 100, easing: cubicOut };
    const m = createMotion(0);
    m.set(100, eased);
    m.stamp(0);
    const before = m.value(40);
    const speed = m.value(40.5) - m.value(40);
    // Nudge the target a little further, mid-flight.
    m.set(105, eased);
    m.stamp(40);
    expect(m.value(40)).toBeCloseTo(before, 9);
    // The running motion keeps its speed and the nudge adds to it. A tween restarted from
    // the current value would slow down here: (105 − 78.4) · 3 / 100 < 100 · 3 · 0.6² / 100.
    expect(m.value(40.5) - m.value(40)).toBeGreaterThan(speed);
    expect(m.value(140)).toBe(105);
    expect(m.moving(140)).toBe(false);
  });

  it('follows a target moved every frame as one curve, ending on it', () => {
    const m = createMotion(0);
    let last = 0;
    for (let frame = 0; frame < 10; frame++) {
      m.set((frame + 1) * 10, timing);
      m.stamp(frame * 16);
      const v = m.value(frame * 16 + 8);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    expect(m.value(10_000)).toBe(100);
  });

  it('ignores repeated targets and jumps on non-finite ones', () => {
    const m = createMotion(1);
    m.set(1, timing);
    expect(m.moving(0)).toBe(false);
    m.set(Number.NaN, timing);
    expect(m.value(0)).toBeNaN();
    m.set(5, timing);
    expect(m.value(0)).toBe(5);
  });

  it('settles at once when the target is set again without timing mid-flight', () => {
    // A resize or reduced motion re-sets the same targets without timing: no animation left.
    const m = createMotion(0);
    m.set(10, timing);
    m.stamp(0);
    expect(m.value(50)).toBeCloseTo(5);
    m.set(10, null);
    expect(m.value(50)).toBe(10);
    expect(m.moving(50)).toBe(false);

    const d = createDomainMotion([0, 10]);
    d.set([0, 20], timing);
    d.stamp(0);
    d.set([0, 20], null);
    expect(d.value(50)).toEqual([0, 20]);
    expect(d.moving(50)).toBe(false);
  });

  it('animates log domains in log space and jumps when the scale type changes', () => {
    const d = createDomainMotion([1, 10], true);
    d.set([1, 1000], timing, true);
    d.stamp(0);
    const [, hi] = d.value(50);
    expect(hi).toBeCloseTo(100); // halfway in decades
    d.set([0, 50], timing, false);
    expect(d.value(50)).toEqual([0, 50]);
    expect(d.moving(50)).toBe(false);
  });
});

const tick = (value: number, label = String(value)): AxisTick => ({
  value,
  position: value,
  label,
  anchor: 'middle',
});

describe('tick flow', () => {
  it('keeps shared ticks, fades new ones in and old ones out, positioned by the scale', () => {
    const flow = createTickFlow();
    flow.update([tick(0), tick(50), tick(100)], timing);
    expect(flow.at(0, (v) => v, [0, 300]).map((t) => t.opacity)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);

    flow.update([tick(0), tick(100), tick(200)], timing);
    flow.stamp(0);
    const mid = flow.at(50, (v) => v * 2, [0, 1000]);
    const byValue = new Map(mid.map((t) => [t.value, t]));
    expect(byValue.get(0)?.opacity).toBeUndefined();
    expect(byValue.get(100)?.opacity).toBeUndefined();
    expect(byValue.get(50)?.opacity).toBeCloseTo(0.5);
    expect(byValue.get(200)?.opacity).toBeCloseTo(0.5);
    // Positions come from the current scale.
    expect(byValue.get(50)?.position).toBe(100);

    expect(flow.moving(200)).toBe(false);
    expect(flow.at(200, (v) => v, [0, 300]).map((t) => t.value)).toEqual([0, 100, 200]);
  });

  it('leaves out ticks outside the plot and applies changes at once without timing', () => {
    const flow = createTickFlow();
    flow.update([tick(0), tick(50), tick(100)], null);
    expect(flow.at(0, (v) => v, [0, 60]).map((t) => t.value)).toEqual([0, 50]);
    flow.update([tick(10)], null);
    expect(flow.at(0, (v) => v, [0, 60]).map((t) => t.value)).toEqual([10]);
    expect(flow.moving(0)).toBe(false);

    // A tick fading in is shown in full once the same ticks come without timing.
    flow.update([tick(10), tick(20)], timing);
    flow.stamp(0);
    flow.update([tick(10), tick(20)], null);
    expect(flow.at(50, (v) => v, [0, 60]).map((t) => t.opacity)).toEqual([undefined, undefined]);
    expect(flow.moving(50)).toBe(false);
  });
});

describe('carrying values across a data change', () => {
  it('matches points by x, so a window shifted by one point keeps every value', () => {
    const from = carryValues([1, 2, 3, 4], [10, 20, 30, 40], [2, 3, 4, 5]);
    // 2–4 keep their values; 5 starts from the last old value.
    expect(Array.from(from)).toEqual([20, 30, 40, 40]);
  });

  it('interpolates new points between old ones and keeps gaps', () => {
    expect(Array.from(carryValues([0, 10], [0, 100], [5]))).toEqual([50]);
    expect(Array.from(carryValues([0, 10, 20], [0, Number.NaN, 20], [5]))).toEqual([0]);
    expect(Array.from(carryValues([], [], [1, 2]))).toEqual([Number.NaN, Number.NaN]);
    expect(Array.from(carryValues([5, 6], [1, 2], [1]))).toEqual([1]);
  });

  it('matches categories by label; new ones enter at the given value', () => {
    expect(Array.from(carryCategories(['a', 'b'], [1, 2], ['b', 'c', 'a'], 0))).toEqual([2, 0, 1]);
  });
});
