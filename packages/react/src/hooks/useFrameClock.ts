import { cancelFrame, requestFrame } from '@startupjafari/charts-core/internal';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface FrameClock {
  /**
   * Time of the last animation frame this component rendered for (0 before the first).
   * Renders read time only from here, so they stay pure.
   */
  now: number;
  /** Renders again at the next animation frame (once, however often it is called). */
  request(): void;
}

/**
 * A per-component animation clock: `request()` schedules one frame; at that frame `onFrame`
 * runs with the frame time, then the component renders with `now` set to it. Nothing is
 * scheduled unless requested, and a pending frame is cancelled on unmount.
 */
export function useFrameClock(onFrame: (now: number) => void): FrameClock {
  const [now, setNow] = useState(0);
  const handle = useRef<number | null>(null);
  const callback = useRef(onFrame);
  callback.current = onFrame;
  const request = useCallback(() => {
    if (handle.current !== null) return;
    handle.current = requestFrame((time) => {
      handle.current = null;
      callback.current(time);
      setNow(time);
    });
  }, []);
  useEffect(
    () => () => {
      if (handle.current !== null) cancelFrame(handle.current);
      handle.current = null;
    },
    [],
  );
  return { now, request };
}
