import type { Extent } from '../types';
import type { EasingFunction } from './easing';

/**
 * How a change of target animates.
 *
 * @internal
 */
export interface MotionTiming {
  /** ms */
  duration: number;
  easing: EasingFunction;
}

interface Segment {
  /** Remaining offset from the target when the segment starts (old target − new target). */
  delta: number;
  /** Frame time the segment starts at; `null` until the next `stamp()`. */
  start: number | null;
  duration: number;
  easing: EasingFunction;
}

/**
 * A number that animates towards a target and can be redirected at any moment.
 *
 * Every change of target adds one segment: the jump between the old and the new target,
 * eased away over `duration` (additive animation). The value is the target plus what is
 * left of every running segment, so a redirect never jumps and never restarts the motion:
 * earlier segments keep running with their own speed while the new one starts. A drag
 * that moves the target every frame therefore produces one smooth curve, not a chain of
 * restarted tweens.
 *
 * Time is passed in, never read: segments start at the next `stamp(now)` (an animation
 * frame), so a target set during a render with an old clock still animates in full.
 *
 * @internal
 */
export interface Motion {
  /** The value the motion settles on. */
  readonly target: number;
  /** Value at frame time `now`. */
  value(now: number): number;
  /** True while the value still differs from the target at `now`. */
  moving(now: number): boolean;
  /** Moves the target: animated with `timing`, or at once when `timing` is null. */
  set(target: number, timing: MotionTiming | null): void;
  /** Starts the segments added since the last stamp at `now`. */
  stamp(now: number): void;
}

/** Segments kept per motion; a target moved every frame for longer than this drops the oldest. */
const MAX_SEGMENTS = 64;

/** @internal */
export function createMotion(initial: number): Motion {
  let target = initial;
  let segments: Segment[] = [];
  const progress = (s: Segment, now: number) =>
    s.start === null ? 0 : Math.min(1, Math.max(0, (now - s.start) / s.duration));
  return {
    get target() {
      return target;
    },
    value(now) {
      let v = target;
      for (const s of segments) {
        const p = progress(s, now);
        if (p < 1) v += s.delta * (1 - s.easing(p));
      }
      return v;
    },
    moving(now) {
      if (segments.length) segments = segments.filter((s) => progress(s, now) < 1);
      return segments.length > 0;
    },
    set(next, timing) {
      // Without timing the value is the target at once, also when only the motion was left.
      if (!timing || !(timing.duration > 0) || !Number.isFinite(next) || !Number.isFinite(target)) {
        target = next;
        segments = [];
        return;
      }
      if (Object.is(next, target)) return;
      if (segments.length >= MAX_SEGMENTS) segments.shift();
      segments.push({
        delta: target - next,
        start: null,
        duration: timing.duration,
        easing: timing.easing,
      });
      target = next;
    },
    stamp(now) {
      for (const s of segments) if (s.start === null) s.start = now;
    },
  };
}

/**
 * Two motions for the ends of a domain. Log domains move in log10 space, so a decade takes
 * the same time at every magnitude; switching between linear and log jumps.
 *
 * @internal
 */
export interface DomainMotion {
  readonly target: Extent;
  value(now: number): Extent;
  moving(now: number): boolean;
  set(target: Extent, timing: MotionTiming | null, log?: boolean): void;
  stamp(now: number): void;
}

/** @internal */
export function createDomainMotion(initial: Extent, initialLog = false): DomainMotion {
  let log = initialLog;
  let target: Extent = [initial[0], initial[1]];
  const to = (v: number) => (log ? Math.log10(v) : v);
  const from = (v: number) => (log ? 10 ** v : v);
  const lo = createMotion(to(initial[0]));
  const hi = createMotion(to(initial[1]));
  return {
    get target() {
      return target;
    },
    value(now) {
      if (!lo.moving(now) && !hi.moving(now)) return target;
      return [from(lo.value(now)), from(hi.value(now))];
    },
    moving(now) {
      // Both ends are checked (and pruned) every time.
      const a = lo.moving(now);
      const b = hi.moving(now);
      return a || b;
    },
    set(next, timing, nextLog = false) {
      if (next[0] === target[0] && next[1] === target[1] && nextLog === log && timing) return;
      const t = nextLog === log ? timing : null;
      log = nextLog;
      target = [next[0], next[1]];
      lo.set(to(next[0]), t);
      hi.set(to(next[1]), t);
    },
    stamp(now) {
      lo.stamp(now);
      hi.stamp(now);
    },
  };
}
