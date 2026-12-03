import type { ViewWindow } from '@startupjafari/charts-core/internal';
import type { ZoomAxis } from './useZoomGestures';

/**
 * A zoom axis over the fitted drawing (pixels of the unzoomed plot): the view window is the
 * visible part of it, `null` when everything shows.
 */
export function viewAxis(
  dim: 'x' | 'y',
  plot: { x: number; y: number; width: number; height: number },
  view: ViewWindow | null,
  setView: (update: (v: ViewWindow | null) => ViewWindow | null) => void,
): ZoomAxis {
  const full = (k: 'x' | 'y'): readonly [number, number] =>
    k === 'x' ? [plot.x, plot.x + plot.width] : [plot.y, plot.y + plot.height];
  const [lo, hi] = full(dim);
  return {
    dim,
    bounds: [lo, hi],
    minSpan: Math.max(1e-6, (hi - lo) / 20),
    domain: view ? view[dim] : null,
    pixels: [lo, hi],
    set: (d) =>
      setView((v) => {
        const next: ViewWindow = { x: v?.x ?? full('x'), y: v?.y ?? full('y') };
        next[dim] = d ?? full(dim);
        const isFull = (k: 'x' | 'y') => next[k][0] === full(k)[0] && next[k][1] === full(k)[1];
        return isFull('x') && isFull('y') ? null : next;
      }),
  };
}
