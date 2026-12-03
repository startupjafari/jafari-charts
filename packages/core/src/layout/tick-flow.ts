import { createMotion, type Motion, type MotionTiming } from '../interpolation/motion';
import type { AxisTick } from './axis';

/**
 * Axis ticks that flow with an animated scale instead of jumping: a tick keeps its value and
 * rides the scale to its new position; ticks that leave the settled set fade out while they
 * move, new ones fade in. Ticks present before and after never blink.
 *
 * @internal
 */
export interface TickFlow {
  /**
   * Sets the ticks the axis settles on (matched by value). `timing` null applies them at
   * once (first layout, resize, reduced motion).
   */
  update(ticks: readonly AxisTick[], timing: MotionTiming | null): void;
  /**
   * Ticks to draw at `now`: positions from `map` (the scale as currently shown), only those
   * inside `range` (px, either order); fading ones carry `opacity`.
   */
  at(now: number, map: (value: number) => number, range: readonly [number, number]): AxisTick[];
  moving(now: number): boolean;
  stamp(now: number): void;
}

/** Below this opacity a fading tick is not drawn. */
const INVISIBLE = 0.01;

/** @internal */
export function createTickFlow(): TickFlow {
  const entries = new Map<number, { tick: AxisTick; opacity: Motion }>();
  let started = false;
  return {
    update(ticks, timing) {
      const seen = new Set<number>();
      for (const tick of ticks) {
        seen.add(tick.value);
        const entry = entries.get(tick.value);
        if (entry) {
          entry.tick = tick;
          entry.opacity.set(1, timing);
        } else {
          const opacity = createMotion(started && timing ? 0 : 1);
          opacity.set(1, timing);
          entries.set(tick.value, { tick, opacity });
        }
      }
      for (const [value, entry] of entries) {
        if (seen.has(value)) continue;
        if (timing) entry.opacity.set(0, timing);
        else entries.delete(value);
      }
      started = true;
    },
    at(now, map, range) {
      const lo = Math.min(range[0], range[1]) - 0.5;
      const hi = Math.max(range[0], range[1]) + 0.5;
      const out: AxisTick[] = [];
      for (const [value, { tick, opacity }] of entries) {
        const o = Math.min(1, opacity.value(now));
        if (o < INVISIBLE) continue;
        const position = map(value);
        if (!Number.isFinite(position) || position < lo || position > hi) continue;
        out.push(o >= 1 ? { ...tick, position } : { ...tick, position, opacity: o });
      }
      return out.sort((a, b) => a.value - b.value);
    },
    moving(now) {
      let any = false;
      for (const [value, entry] of entries) {
        if (entry.opacity.moving(now)) any = true;
        else if (entry.opacity.target === 0) entries.delete(value);
      }
      return any;
    },
    stamp(now) {
      for (const entry of entries.values()) entry.opacity.stamp(now);
    },
  };
}
