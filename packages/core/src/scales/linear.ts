import type { Extent } from '../types';
import { linearTicks, niceDomain } from './ticks';

/** Options of `createLinearScale`. */
export interface LinearScaleOptions {
  /** Data interval `[d0, d1]`. */
  domain: Extent;
  /** Pixel interval `[r0, r1]` (may be reversed, e.g. for a y axis). */
  range: Extent;
  /** Round the domain to tick-friendly bounds (a number: for that many ticks; `true`: 5). */
  nice?: boolean | number;
  /** Clamp mapped values to the range. */
  clamp?: boolean;
}

/** A linear mapping from data values to pixels. */
export interface LinearScale {
  readonly kind: 'linear';
  /** Domain after `nice` rounding. */
  readonly domain: Extent;
  readonly range: Extent;
  /** Pixel position of a value (the range centre for an empty domain). */
  map(value: number): number;
  /** Value at a pixel position. */
  invert(pixel: number): number;
  /** Round tick values inside the domain (about `count`, default 5). */
  ticks(count?: number): number[];
}

/** Creates a linear scale. */
export function createLinearScale(options: LinearScaleOptions): LinearScale {
  const { range, clamp = false } = options;
  const domain: Extent = options.nice
    ? niceDomain(options.domain, typeof options.nice === 'number' ? options.nice : 5)
    : options.domain;
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const dSpan = d1 - d0;
  const rSpan = r1 - r0;
  const degenerate = dSpan === 0 || !Number.isFinite(dSpan);
  const rMin = Math.min(r0, r1);
  const rMax = Math.max(r0, r1);

  return {
    kind: 'linear',
    domain,
    range,
    map(value) {
      if (degenerate) return (r0 + r1) / 2;
      const px = r0 + ((value - d0) / dSpan) * rSpan;
      return clamp ? Math.min(rMax, Math.max(rMin, px)) : px;
    },
    invert(pixel) {
      if (rSpan === 0) return d0;
      const t = (pixel - r0) / rSpan;
      return d0 + (clamp ? Math.min(1, Math.max(0, t)) : t) * dSpan;
    },
    ticks(count = 5) {
      return linearTicks(d0, d1, count);
    },
  };
}
