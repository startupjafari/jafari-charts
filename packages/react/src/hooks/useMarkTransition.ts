import { tween, type EasingFunction, type Mark } from '@startupjafari/charts-core';
import { enterState, markComplexity, transitionMarks } from '@startupjafari/charts-core/internal';
import { useRef, useState } from 'react';
import { useIsomorphicLayoutEffect } from '../internal/env';

export interface TransitionOptions {
  enabled: boolean;
  /** Animate from enter states on the first measured render (client mounts only). */
  initial: boolean;
  duration: number;
  easing: EasingFunction;
  /** False until the container has been measured. */
  ready: boolean;
  /** Changes whenever the chart size changes; size changes never animate. */
  sizeKey: string;
  /** Skip transitions above this many points (heavy animations are off by default). */
  maxComplexity: number;
  /**
   * Marks morph only when this value changes; other changes (zoom, pan, a chart that animates
   * its own scales) are drawn as they are. `undefined`: every change morphs.
   */
  morphKey?: unknown;
}

/**
 * Animates between successive mark lists. Each data change plans one tween
 * (≈200 ms) and then stops — no work is scheduled while the chart is idle.
 * Pending frames are cancelled on unmount and when a new update arrives.
 * Outside a tween the marks are returned as given (no extra render).
 */
export function useMarkTransition(marks: Mark[], options: TransitionOptions): Mark[] {
  const [tweened, setTweened] = useState<Mark[] | null>(null);
  const shown = useRef<Mark[]>(marks);
  const wasReady = useRef(false);
  const lastSize = useRef(options.sizeKey);
  const lastMorph = useRef(options.morphKey);
  const { enabled, initial, duration, easing, ready, sizeKey, maxComplexity, morphKey } = options;

  useIsomorphicLayoutEffect(() => {
    const snap = () => {
      shown.current = marks;
      setTweened(null);
    };
    const firstReady = ready && !wasReady.current;
    wasReady.current = ready;
    const resized = lastSize.current !== sizeKey;
    lastSize.current = sizeKey;
    const sameData = morphKey !== undefined && Object.is(lastMorph.current, morphKey);
    lastMorph.current = morphKey;

    if (!ready || !enabled || duration <= 0 || markComplexity(marks) > maxComplexity) return snap();
    let from: Mark[];
    if (firstReady) {
      if (!initial) return snap();
      from = marks.map(enterState);
    } else if (resized || sameData) {
      return snap();
    } else {
      from = shown.current;
    }
    const plan = transitionMarks(from, marks);
    if (plan.static) return snap();
    const start = plan.at(0);
    shown.current = start;
    setTweened(start);
    return tween({
      duration,
      easing,
      onUpdate: (t) => {
        const next = plan.at(t);
        shown.current = next;
        setTweened(t >= 1 ? null : next);
      },
    });
  }, [marks, ready, enabled, sizeKey, morphKey]);

  return tweened ?? marks;
}
