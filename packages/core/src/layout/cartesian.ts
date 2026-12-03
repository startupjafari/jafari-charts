import { niceDomain } from '../scales/ticks';
import { createBandScale, createPointScale, isBandScale, type BandScale } from '../scales/band';
import { createLinearScale, type LinearScale } from '../scales/linear';
import { createLogScale, type LogScale } from '../scales/log';
import { createTimeScale, type TimeScale } from '../scales/time';
import type { Extent, Margins, Rect } from '../types';
import {
  bandTicks,
  continuousTicks,
  LABEL_LINE_HEIGHT,
  maxLabelWidth,
  type AxisTick,
  type ContinuousScale,
} from './axis';

/** @internal */
export interface ValueDomainOptions {
  /**
   * Include zero in the domain. `'auto'` includes it when all values share a sign
   * and zero is reasonably close (min ≤ 25% of max), as in count data.
   */
  includeZero?: boolean | 'auto';
  /** Round the domain to tick-friendly bounds (default true). */
  nice?: boolean;
  /** Fixed lower bound (overrides the data). */
  min?: number;
  /** Fixed upper bound (overrides the data). */
  max?: number;
  /** Logarithmic domains never include zero and are padded to powers of ten. */
  log?: boolean;
  /** Whole-number axis (counts): a nice domain is also rounded out to whole numbers. */
  integer?: boolean;
}

/**
 * Turns a data extent into a display domain. Handles empty data, all-equal
 * values, all-zero values and mixed signs without ever producing a zero span.
 *
 * @internal
 */
export function resolveValueDomain(
  extent: Extent,
  options: ValueDomainOptions = {},
): [number, number] {
  const { includeZero = true, nice = true, log = false } = options;
  let [lo, hi] = extent;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = log ? 1 : 0;
    hi = log ? 10 : 1;
  }
  if (log) {
    if (lo <= 0) lo = hi > 0 ? Math.min(hi, 1) / 10 : 1;
    if (hi <= lo) hi = lo * 10;
  } else {
    const zero =
      includeZero === true ||
      (includeZero === 'auto' && ((lo >= 0 && lo <= hi * 0.25) || (hi <= 0 && hi >= lo * 0.25)));
    if (zero) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    if (lo === hi) {
      if (lo === 0) hi = 1;
      else {
        const pad = Math.abs(lo) * 0.1 || 1;
        lo -= pad;
        hi += pad;
      }
    }
  }
  if (options.min !== undefined && Number.isFinite(options.min)) lo = options.min;
  if (options.max !== undefined && Number.isFinite(options.max)) hi = options.max;
  if (hi < lo) [lo, hi] = [hi, lo];
  if (lo === hi) hi = lo + 1;
  if (nice && !log) {
    const [nLo, nHi] = niceDomain([lo, hi], 5);
    lo = options.min !== undefined ? lo : nLo;
    hi = options.max !== undefined ? hi : nHi;
    if (options.integer) {
      if (options.min === undefined) lo = Math.floor(lo);
      if (options.max === undefined) hi = Math.ceil(hi);
    }
  }
  return [lo, hi];
}

/** @internal */
export type AxisSpec =
  | {
      kind: 'linear' | 'log';
      domain: Extent;
      /**
       * Domain the tick values and label margins are chosen for, when it differs from the
       * drawn `domain` (the settled domain while the drawn one animates towards it). Ticks are
       * still positioned on the drawn scale, so some may lie outside the plot.
       */
      tickDomain?: Extent;
      format?: (value: number) => string;
      tickCount?: number;
      hidden?: boolean;
      /** Whole-number ticks only. */
      integer?: boolean;
    }
  | {
      kind: 'time';
      domain: Extent;
      /** See the linear axis. */
      tickDomain?: Extent;
      utc?: boolean;
      format?: (value: number) => string;
      tickCount?: number;
      hidden?: boolean;
    }
  | {
      kind: 'band' | 'point';
      labels: readonly string[];
      paddingInner?: number;
      paddingOuter?: number;
      format?: (label: string, index: number) => string;
      hidden?: boolean;
      maxLabelWidth?: number;
      /** Wrap long labels onto up to this many lines (default 1: truncate). */
      maxLines?: number;
      /** Index of the first label in the full category list (zoomed window). */
      offset?: number;
    };

/** Any scale a cartesian axis can use. */
export type AnyScale = LinearScale | LogScale | TimeScale | BandScale;

/** @internal */
export interface FrameOptions {
  width: number;
  height: number;
  x: AxisSpec;
  y: AxisSpec;
  /** Optional secondary value axis on the right. */
  y2?: AxisSpec;
  /** Space around the plot in addition to axis labels. */
  padding?: Partial<Margins>;
  fontSize?: number;
  locale?: string;
  /** Distance between tick labels and the plot, px. */
  tickPadding?: number;
  /**
   * Widths reserved for the y (left) and y2 (right) tick labels, px, instead of the widest
   * label: an animated layout passes the width it is moving through, so the plot edge glides
   * when the labels get wider or narrower. `CartesianFrame.labelWidths` still reports the
   * widths the labels need.
   */
  labelWidths?: { left?: number; right?: number };
}

/**
 * Layout of a cartesian chart (`useChart().frame`). `x` and `y` are the *drawn* horizontal
 * and vertical axes: in horizontal bar charts `y` is the category (band) scale and `x` the
 * value scale.
 */
export interface CartesianFrame {
  /** Surface width, px. */
  width: number;
  /** Surface height, px. */
  height: number;
  /** Plot rectangle inside the axes, px. */
  plot: Rect;
  /** Scale of the horizontal axis. */
  x: AnyScale;
  /** Scale of the vertical (left) axis. */
  y: AnyScale;
  /** Scale of the secondary (right) value axis, or null. */
  y2: LinearScale | LogScale | null;
  /** Ticks of the horizontal axis. */
  xTicks: AxisTick[];
  /** Ticks of the left axis. */
  yTicks: AxisTick[];
  /** Ticks of the right axis (empty without one). */
  y2Ticks: AxisTick[];
  /** Widths the y and y2 tick labels need, px (0 for an axis without labels). */
  labelWidths: { left: number; right: number };
}

const DEFAULT_PADDING: Margins = { top: 10, right: 12, bottom: 4, left: 4 };

function makeScale(spec: AxisSpec, range: Extent): AnyScale {
  switch (spec.kind) {
    case 'linear':
      return createLinearScale({ domain: spec.domain, range });
    case 'log':
      return createLogScale({ domain: spec.domain, range });
    case 'time':
      return createTimeScale({ domain: spec.domain, range, utc: spec.utc ?? false });
    case 'band':
      return createBandScale({
        domain: spec.labels,
        range,
        paddingInner: spec.paddingInner ?? 0.28,
        paddingOuter: spec.paddingOuter ?? 0.14,
        ...(spec.offset ? { offset: spec.offset } : {}),
      });
    case 'point':
      return createPointScale({
        domain: spec.labels,
        range,
        padding: spec.paddingOuter ?? 0.5,
        ...(spec.offset ? { offset: spec.offset } : {}),
      });
  }
}

function ticksFor(
  spec: AxisSpec,
  scale: AnyScale,
  direction: 'x' | 'y',
  fontSize: number,
  locale: string,
  bounds: readonly [number, number] | undefined,
  maxBandLabel: number,
): AxisTick[] {
  if (spec.hidden && direction === 'x') return [];
  if (isBandScale(scale)) {
    const s = spec as Extract<AxisSpec, { kind: 'band' | 'point' }>;
    return bandTicks({
      scale,
      direction,
      fontSize,
      ...(s.format ? { format: s.format } : {}),
      maxLabelWidth: s.maxLabelWidth ?? maxBandLabel,
      ...(s.maxLines ? { maxLines: s.maxLines } : {}),
      ...(bounds ? { bounds } : {}),
    });
  }
  const s = spec as Exclude<AxisSpec, { kind: 'band' | 'point' }>;
  const settled =
    s.tickDomain && (s.tickDomain[0] !== s.domain[0] || s.tickDomain[1] !== s.domain[1])
      ? (makeScale({ ...s, domain: s.tickDomain }, scale.range) as ContinuousScale)
      : null;
  const ticks = continuousTicks({
    scale: settled ?? scale,
    direction,
    fontSize,
    locale,
    ...(s.format ? { format: s.format } : {}),
    ...(s.tickCount !== undefined ? { count: s.tickCount } : {}),
    ...(bounds ? { bounds } : {}),
    ...(s.kind !== 'time' && s.integer ? { integer: true } : {}),
  });
  // Values and labels of the settled domain, positions on the drawn scale.
  if (settled) for (const t of ticks) t.position = scale.map(t.value);
  return ticks;
}

/**
 * Computes the plot rectangle, scales and axis ticks of a cartesian chart.
 * Order: x label height → y ticks (need the plot height) → left margin from the widest
 * y label → x ticks (need the plot width). No step depends on a later one, so the layout
 * is computed in one deterministic pass. The only look-ahead is for category x labels that
 * may wrap: they are measured once at the one-line layout, and the axis keeps that many
 * lines (wrapping never adds lines the layout did not reserve).
 *
 * @internal
 */
export function computeCartesianFrame(options: FrameOptions): CartesianFrame {
  const { width, height, fontSize = 11, locale = 'en', tickPadding = 8 } = options;
  const pad = { ...DEFAULT_PADDING, ...options.padding };
  const yIsBand = options.y.kind === 'band' || options.y.kind === 'point';
  const top = pad.top;

  // Everything except the x ticks, for x labels of `lines` lines.
  const layout = (lines: number) => {
    const bottom =
      pad.bottom +
      (options.x.hidden ? 0 : Math.ceil(fontSize * LABEL_LINE_HEIGHT * lines) + tickPadding);
    const plotBottom = Math.max(top, height - bottom);
    // Value axes run bottom→top; category axes run top→bottom (first category first).
    const y = makeScale(options.y, yIsBand ? [top, plotBottom] : [plotBottom, top]);
    // Hidden axes still expose tick positions for gridlines.
    const yTicks = options.y.hidden
      ? ticksFor({ ...options.y, hidden: false }, y, 'y', fontSize, locale, undefined, 0)
      : ticksFor(options.y, y, 'y', fontSize, locale, undefined, Math.max(40, width * 0.32));

    let y2: LinearScale | LogScale | null = null;
    let y2Ticks: AxisTick[] = [];
    if (options.y2 && (options.y2.kind === 'linear' || options.y2.kind === 'log')) {
      y2 = makeScale(options.y2, [plotBottom, top]) as LinearScale | LogScale;
      y2Ticks = options.y2.hidden
        ? []
        : ticksFor(options.y2, y2, 'y', fontSize, locale, undefined, 0);
    }

    const leftLabels = options.y.hidden ? 0 : Math.ceil(maxLabelWidth(yTicks, fontSize));
    const rightLabels = y2Ticks.length ? Math.ceil(maxLabelWidth(y2Ticks, fontSize)) : 0;
    const reserved = options.labelWidths;
    const left = pad.left + (options.y.hidden ? 0 : (reserved?.left ?? leftLabels) + tickPadding);
    const right = pad.right + (y2Ticks.length ? (reserved?.right ?? rightLabels) + tickPadding : 0);
    return {
      plotBottom,
      y,
      yTicks,
      y2,
      y2Ticks,
      left,
      plotRight: Math.max(left, width - right),
      labelWidths: { left: leftLabels, right: rightLabels },
    };
  };
  const xTicksFor = (lines: number, l: ReturnType<typeof layout>) => {
    const spec =
      options.x.kind === 'band' || options.x.kind === 'point'
        ? { ...options.x, maxLines: lines }
        : options.x;
    const x = makeScale(spec, [l.left, l.plotRight]);
    return { x, xTicks: ticksFor(spec, x, 'x', fontSize, locale, [0, width], 140) };
  };

  let lines = 1;
  let l = layout(1);
  const maxLines = 'maxLines' in options.x ? (options.x.maxLines ?? 1) : 1;
  if (maxLines > 1 && !options.x.hidden) {
    for (const t of xTicksFor(maxLines, l).xTicks) lines = Math.max(lines, t.lines?.length ?? 1);
    if (lines > 1) l = layout(lines);
  }
  const { x, xTicks } = xTicksFor(lines, l);

  return {
    width,
    height,
    plot: { x: l.left, y: top, width: l.plotRight - l.left, height: l.plotBottom - top },
    x,
    y: l.y,
    y2: l.y2,
    xTicks,
    yTicks: l.yTicks,
    y2Ticks: l.y2Ticks,
    labelWidths: l.labelWidths,
  };
}

/**
 * Pixel position for a value on any scale (band scales use the band centre).
 *
 * @internal
 */
export function scalePosition(scale: AnyScale, value: number): number {
  if (isBandScale(scale)) return scale.center(value);
  return scale.map(value);
}

/**
 * Pixel of the zero baseline on a value scale, clamped to the plot.
 *
 * @internal
 */
export function baselinePosition(scale: LinearScale | LogScale): number {
  const [r0, r1] = scale.range;
  const lo = Math.min(r0, r1);
  const hi = Math.max(r0, r1);
  if (scale.kind === 'log') return r0; // log scales have no zero: bars grow from the domain start
  const z = scale.map(0);
  return Math.min(hi, Math.max(lo, z));
}
