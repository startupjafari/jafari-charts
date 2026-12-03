import { bisectLeft, bisectRight, extent, nearestIndex } from '../algorithms/search';
import type { DimensionType } from '../data/columns';
import { decimate, decimationWidth, type DownsampleMethod } from '../data/downsample';
import { stack, type StackOffset } from '../data/stack';
import { extendExtent, markAppendOnly } from '../data/summary';
import { formatDate, inferDateFormat } from '../formatting/date';
import { createTickFormat } from '../formatting/number';
import { onFillColor } from '../color/color';
import { estimateTextWidth } from '../formatting/text';
import type { CornerRadii, SymbolShape } from '../geometry/shapes';
import type { CurveType } from '../interpolation/curves';
import { isBandScale, type BandScale } from '../scales/band';
import {
  baselinePosition,
  computeCartesianFrame,
  resolveValueDomain,
  type AxisSpec,
  type CartesianFrame,
  type ValueDomainOptions,
} from '../layout/cartesian';
import type { LinearScale } from '../scales/linear';
import type { LogScale } from '../scales/log';
import { areaGradient, type Mark, type RectMark, type TextMark } from '../scene/marks';
import type { Extent, Margins, Rect } from '../types';

/** @internal */
export type CartesianSeriesType = 'line' | 'area' | 'bar';

/** @internal */
export interface CartesianSeriesSpec {
  id: string;
  label: string;
  /** Any CSS colour, including `var(--jc-series-1)`. */
  color: string;
  type: CartesianSeriesType;
  /** Values aligned with the x dimension; NaN marks a missing value. */
  values: Float64Array;
  /** Explicit lower bounds (floating bars, waterfall). */
  base?: Float64Array;
  /** Values shown in labels when they differ from the plotted values (waterfall deltas). */
  display?: Float64Array;
  curve?: CurveType;
  dash?: string;
  axis?: 'y' | 'y2';
  /** Series sharing a stack id are stacked on each other. */
  stack?: string;
  symbol?: SymbolShape;
  visible?: boolean;
  /**
   * How much of the series is shown, 0–1, while it is being hidden or shown (animation):
   * fades its marks, collapses its layer of a stack and narrows its bar slot. A series with
   * `visible: false` stays drawn while its presence is above 0, but takes no part in value
   * domains, hit tests or labels. Default: 1 when visible, 0 when hidden.
   */
  presence?: number;
  /** Draw a marker on every point. Isolated points are always drawn. */
  dots?: boolean;
  strokeWidth?: number;
  /** Area fill style (areas only). */
  fill?: 'gradient' | 'solid';
  fillOpacity?: number;
  /** Per-datum bar colours (e.g. waterfall increases/decreases). */
  colors?: readonly (string | undefined)[];
  /**
   * Bars only: a range drawn as a thin line through the middle of each bar, behind it
   * (candlestick wicks, error bars). Included in the value domain. Bars with whiskers are
   * at least 1px long, so a bar of zero length still shows.
   */
  whiskers?: { low: Float64Array; high: Float64Array };
}

/** @internal */
export interface CartesianAxisOptions extends ValueDomainOptions {
  scale?: 'linear' | 'log';
  format?: (value: number) => string;
  hidden?: boolean;
  tickCount?: number;
}

/** @internal */
export interface CartesianSpec {
  width: number;
  height: number;
  /** `horizontal` puts categories on the y axis (horizontal bars). */
  orientation?: 'vertical' | 'horizontal';
  x: {
    type: DimensionType;
    /** Numeric/time values, sorted ascending for continuous types. */
    values: Float64Array;
    /** Category labels (also used for time values rendered as bands). */
    labels: readonly string[];
    utc?: boolean;
    /** Tick label formatter for continuous axes. */
    format?: (value: number) => string;
    hidden?: boolean;
    tickCount?: number;
    /** Visible domain of a continuous axis (zoom). */
    domain?: Extent;
    /**
     * Visible window of a band (category) axis as inclusive positions `[start, end]`
     * (categorical zoom). Only those categories are laid out, filling the plot.
     */
    range?: readonly [number, number];
    /** Force a band scale (bars always use one). */
    band?: boolean;
    /** Longest a category label line may be, px. */
    maxLabelWidth?: number;
    /**
     * Wrap long category labels onto up to this many lines. Default: 2 for category
     * (string) data, 1 (truncate) for dates and numbers drawn as categories.
     */
    maxLines?: number;
  };
  y?: CartesianAxisOptions;
  y2?: CartesianAxisOptions;
  series: readonly CartesianSeriesSpec[];
  stackOffset?: StackOffset;
  bar?: {
    radius?: number;
    /** Maximum bar thickness, px. */
    maxSize?: number;
    /** Gap between touching bars (grouped and stacked), px. */
    gap?: number;
    /** Space between categories as a fraction of the step (0–1). */
    categoryGap?: number;
  };
  dotSize?: number;
  padding?: Partial<Margins>;
  fontSize?: number;
  locale?: string;
  /** Reduce large series to about two points per pixel (default: LTTB). */
  downsample?: false | { method?: DownsampleMethod; threshold?: number };
  /** Value labels at bar ends. */
  barLabels?: boolean;
  /** Formats bar labels; receives the raw value and series index. */
  labelFormat?: (value: number, series: number) => string;
  /**
   * Domains as currently drawn while they animate towards the settled ones (zoom, data and
   * series changes). Marks and tick positions follow these; tick values, label margins and
   * `CartesianModel.domains` still come from the settled view.
   */
  view?: CartesianView;
}

/**
 * Drawn domains of an animating view (see `CartesianSpec.view`).
 *
 * @internal
 */
export interface CartesianView {
  /** Drawn domain of a continuous x dimension (the settled one is `x.domain`). */
  x?: Extent;
  /** Drawn domain of the value axis. */
  y?: Extent;
  /** Drawn domain of the secondary value axis. */
  y2?: Extent;
  /** Drawn widths of the y and y2 label columns, px (see `FrameOptions.labelWidths`). */
  labelWidths?: { left?: number; right?: number };
}

/**
 * Value domains a chart settles on, from the visible series in the visible x range.
 *
 * @internal
 */
export interface CartesianDomains {
  y: Extent;
  /** `null` without a secondary axis. */
  y2: Extent | null;
}

/** @internal */
export interface CartesianHit {
  /** Position in the (sorted) x dimension. */
  position: number;
  /** Series index (into `spec.series`), or -1 for the whole category. */
  series: number;
}

/** @internal */
export interface CartesianModel {
  frame: CartesianFrame;
  marks: Mark[];
  labels: TextMark[];
  orientation: 'vertical' | 'horizontal';
  /** True when x is drawn as categories (bands). */
  band: boolean;
  /** Number of positions along x. */
  length: number;
  /** Positions inside the visible (zoomed) range, inclusive. */
  visible: [number, number];
  /** Settled value domains (equal to the drawn ones unless `spec.view` animates them). */
  domains: CartesianDomains;
  /**
   * Lower/upper bound of every series in data units (stacked values are cumulative). `lo`
   * is empty for a series drawn from zero (no stack, no base).
   */
  lo: Float64Array[];
  hi: Float64Array[];
  /** Pixel anchor of a series value (top of a bar / point on a line). */
  point(series: number, position: number): { x: number; y: number } | null;
  /** Pixel position of an x position along the category/x axis. */
  position(position: number): number;
  /** Position nearest to a pixel along the category/x axis (clamped to the visible range). */
  indexAt(pixel: number): number;
  /** Band rectangle of a position (for cursors), null for continuous axes. */
  bandRect(position: number): Rect | null;
  hitTest(x: number, y: number, mode?: 'shared' | 'item'): CartesianHit | null;
  /** Rectangle of a bar mark, for highlighting. */
  barRect(series: number, position: number): RectMark | null;
}

const NO_SERIES = -1;

/** Default format for category labels derived from time values. */
function timeLabels(values: Float64Array, locale: string, utc: boolean): string[] {
  const fmt = inferDateFormat(values, utc);
  // Drop the year when every value falls in the same year.
  const years = new Set<number>();
  for (let i = 0; i < Math.min(values.length, 2000); i++) {
    const t = values[i] as number;
    if (Number.isFinite(t))
      years.add(utc ? new Date(t).getUTCFullYear() : new Date(t).getFullYear());
  }
  const opts: Intl.DateTimeFormatOptions = { ...fmt };
  if (years.size <= 1) delete opts.year;
  return Array.from(values, (t) => formatDate(t, { locale, ...opts }));
}

interface Stacked {
  lo: Float64Array[];
  hi: Float64Array[];
  /** Number of stacks with at least one member. */
  stacks: number;
}

/** Lower bounds of a series drawn from zero (no stack, no base): nothing to allocate. */
const FROM_ZERO = new Float64Array(0);

/**
 * Lower/upper bounds of every series: stacked series are cumulative over the `member` series
 * of their stack, each scaled by its `weight` (a series being hidden collapses its layer).
 */
function stackSeries(
  series: readonly CartesianSeriesSpec[],
  n: number,
  stackOffset: StackOffset,
  member: (s: CartesianSeriesSpec) => boolean,
  weight: ((s: CartesianSeriesSpec) => number) | null,
): Stacked {
  const lo: Float64Array[] = series.map(() => FROM_ZERO);
  const hi: Float64Array[] = series.map((s) => s.values);
  const stacks = new Map<string, number[]>();
  series.forEach((s, i) => {
    if (s.stack && member(s)) stacks.set(s.stack, [...(stacks.get(s.stack) ?? []), i]);
  });
  for (const members of stacks.values()) {
    const offset =
      series[members[0] as number]?.type === 'area' && stackOffset === 'diverging'
        ? 'zero'
        : stackOffset;
    const result = stack(
      members.map((i) => {
        const s = series[i] as CartesianSeriesSpec;
        const w = weight ? weight(s) : 1;
        return w >= 1 ? s.values : s.values.map((v) => v * w);
      }),
      offset,
    );
    members.forEach((i, k) => {
      lo[i] = result.y0[k] as Float64Array;
      // Keep gaps where the original value is missing (lines/areas break there).
      const raw = (series[i] as CartesianSeriesSpec).values;
      const top = result.y1[k] as Float64Array;
      if (series[i]?.type !== 'bar')
        for (let p = 0; p < n; p++) if (!Number.isFinite(raw[p] as number)) top[p] = Number.NaN;
      hi[i] = top;
      // Stacks are never written to again: summaries and decimation may reuse their work.
      markAppendOnly(top.buffer);
      markAppendOnly((lo[i] as Float64Array).buffer);
    });
  }
  series.forEach((s, i) => {
    if (s.base) lo[i] = s.base;
  });
  return { lo, hi, stacks: stacks.size };
}

const visibleOf = (s: CartesianSeriesSpec) => s.visible !== false;
/** Presence of a series, 0–1 (see `CartesianSeriesSpec.presence`). */
const weightOf = (s: CartesianSeriesSpec) =>
  Math.min(1, Math.max(0, s.presence ?? (visibleOf(s) ? 1 : 0)));

/**
 * The last stacks and value domains computed for a series array. An animating chart lays
 * itself out at every frame with the same settled series (only the drawn view moves), so
 * the stacks (O(series × n)) and the scan for the value domains (O(visible)) are reused;
 * a new series array (new data, a series shown or hidden) starts over.
 */
interface SettleCache {
  n: number;
  xs: Float64Array;
  stackOffset: StackOffset;
  stacked: Stacked;
  domains: {
    v0: number;
    v1: number;
    y: CartesianAxisOptions | undefined;
    y2: CartesianAxisOptions | undefined;
    value: CartesianDomains;
  } | null;
}
const settleCache = new WeakMap<readonly CartesianSeriesSpec[], SettleCache>();

/** Everything the settled view needs: stacks, the visible x range and the value domains. */
function settle(spec: CartesianSpec) {
  const series = spec.series;
  const n = Math.max(spec.x.values.length, spec.x.labels.length);
  const hasBars = series.some((s) => s.type === 'bar');
  const band = hasBars || spec.x.type === 'category' || spec.x.band === true;
  const stackOffset = spec.stackOffset ?? 'diverging';
  const xs = spec.x.values;
  let cache = settleCache.get(series);
  if (!cache || cache.n !== n || cache.xs !== xs || cache.stackOffset !== stackOffset) {
    cache = {
      n,
      xs,
      stackOffset,
      stacked: stackSeries(series, n, stackOffset, visibleOf, null),
      domains: null,
    };
    settleCache.set(series, cache);
  }
  const stacked = cache.stacked;

  /** Positions drawn for a continuous x domain (one beyond each edge) or the band window. */
  const rangeOf = (domain: Extent | undefined): [number, number] => {
    let v0 = 0;
    let v1 = n - 1;
    if (!band && domain && n > 0) {
      v0 = Math.max(0, bisectLeft(xs, domain[0]) - 1);
      v1 = Math.min(n - 1, bisectRight(xs, domain[1]));
    } else if (band && spec.x.range && n > 0) {
      const [r0, r1] = spec.x.range;
      const a = Math.round(Math.min(r0, r1));
      const b = Math.round(Math.max(r0, r1));
      if (Number.isFinite(a) && Number.isFinite(b)) {
        v0 = Math.min(n - 1, Math.max(0, a));
        v1 = Math.min(n - 1, Math.max(v0, b));
      }
    }
    return [v0, v1];
  };
  const [v0, v1] = rangeOf(spec.x.domain);
  const expand = stackOffset === 'expand' && stacked.stacks > 0;

  const domainFor = (axis: 'y' | 'y2'): Extent => {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    let anyFill = false;
    series.forEach((s, i) => {
      if (!visibleOf(s) || (s.axis ?? 'y') !== axis) return;
      const h = stacked.hi[i] as Float64Array;
      const l = stacked.lo[i] as Float64Array;
      const filled = s.type !== 'line' || Boolean(s.stack) || Boolean(s.base);
      if (filled) anyFill = true;
      if (!l.length) {
        // Drawn from zero: the extent of the values (from block summaries on large
        // columns), and zero for a filled series with any value in the window.
        const e: [number, number] = [min, max];
        const any: [number, number] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
        extendExtent(h, v0, v1, any);
        if (any[0] <= any[1]) {
          e[0] = Math.min(e[0], any[0], filled ? 0 : any[0]);
          e[1] = Math.max(e[1], any[1], filled ? 0 : any[1]);
        }
        min = e[0];
        max = e[1];
        return;
      }
      for (let p = v0; p <= v1; p++) {
        const v = h[p] as number;
        if (Number.isFinite(v)) {
          if (v < min) min = v;
          if (v > max) max = v;
        }
        if (filled) {
          const b = l[p] as number;
          if (Number.isFinite(b) && Number.isFinite(s.values[p] as number)) {
            if (b < min) min = b;
            if (b > max) max = b;
          }
        }
        if (s.whiskers) {
          const a = s.whiskers.low[p] as number;
          const b = s.whiskers.high[p] as number;
          if (a < min) min = a;
          if (b > max) max = b;
        }
      }
    });
    const opts = axis === 'y' ? spec.y : spec.y2;
    const log = opts?.scale === 'log';
    const pct = expand && axis === 'y';
    return resolveValueDomain(pct ? [Math.min(0, min), Math.max(1, max)] : [min, max], {
      includeZero: opts?.includeZero ?? (anyFill ? true : 'auto'),
      nice: opts?.nice ?? !pct,
      log,
      ...(opts?.integer ? { integer: true } : {}),
      ...(opts?.min !== undefined ? { min: opts.min } : pct ? { min: Math.min(0, min) } : {}),
      ...(opts?.max !== undefined ? { max: opts.max } : pct ? { max: 1 } : {}),
    });
  };
  const usesY2 = series.some((s) => s.axis === 'y2');
  const known = cache.domains;
  let domains: CartesianDomains;
  if (known && known.v0 === v0 && known.v1 === v1 && known.y === spec.y && known.y2 === spec.y2) {
    domains = known.value;
  } else {
    domains = { y: domainFor('y'), y2: usesY2 ? domainFor('y2') : null };
    cache.domains = { v0, v1, y: spec.y, y2: spec.y2, value: domains };
  }
  return { series, n, hasBars, band, stackOffset, stacked, rangeOf, v0, v1, expand, domains };
}

/**
 * Value domains a cartesian chart settles on (what `buildCartesianModel` lays out without a
 * `view`): the targets an animated view moves towards.
 *
 * @internal
 */
export function cartesianDomains(spec: CartesianSpec): CartesianDomains {
  return settle(spec).domains;
}

/** @internal */
export function buildCartesianModel(spec: CartesianSpec): CartesianModel {
  const orientation = spec.orientation ?? 'vertical';
  const horizontal = orientation === 'horizontal';
  const locale = spec.locale ?? 'en';
  const fontSize = spec.fontSize ?? 11;
  const settled = settle(spec);
  const { series, n, hasBars, band, stackOffset, domains } = settled;
  const view = spec.view;
  const drawnOf = (s: CartesianSeriesSpec) => weightOf(s) > 0;

  // ---- 1. Stacking -------------------------------------------------------------------------
  // Series being shown or hidden are drawn with their presence; otherwise the settled stacks.
  const transient = series.some(
    (s) => s.presence !== undefined && weightOf(s) !== (visibleOf(s) ? 1 : 0),
  );
  const { lo, hi } = transient
    ? stackSeries(series, n, stackOffset, drawnOf, weightOf)
    : settled.stacked;

  // ---- 2. Visible x range (zoom) -----------------------------------------------------------
  const xs = spec.x.values;
  const [v0, v1] = !band && view?.x ? settled.rangeOf(view.x) : [settled.v0, settled.v1];
  /** First drawn band: band scales index positions relative to it. */
  const bandOffset = band ? v0 : 0;

  // ---- 3. Value domains --------------------------------------------------------------------
  const usesY2 = domains.y2 !== null;
  const valueAxis = (axis: 'y' | 'y2'): AxisSpec => {
    const opts = axis === 'y' ? spec.y : spec.y2;
    const pct = settled.expand && axis === 'y';
    const format = opts?.format ?? (pct ? (v: number) => `${Math.round(v * 100)}%` : undefined);
    const target = (axis === 'y' ? domains.y : domains.y2) as Extent;
    const drawn = view?.[axis];
    return {
      kind: opts?.scale === 'log' ? 'log' : 'linear',
      domain: drawn ?? target,
      ...(drawn ? { tickDomain: target } : {}),
      ...(format ? { format } : {}),
      ...(opts?.hidden ? { hidden: true } : {}),
      ...(opts?.tickCount !== undefined ? { tickCount: opts.tickCount } : {}),
      ...(opts?.integer ? { integer: true } : {}),
    };
  };

  // ---- 4. Category axis --------------------------------------------------------------------
  let categoryAxis: AxisSpec;
  if (band) {
    let labels = spec.x.labels;
    if (spec.x.type === 'time' && labels.length !== n)
      labels = timeLabels(xs, locale, spec.x.utc ?? false);
    else if (spec.x.type === 'number' && labels.length !== n) {
      const f = spec.x.format ?? createTickFormat(Array.from(xs.subarray(0, 2)), locale);
      labels = Array.from(xs, (v) => f(v));
    }
    categoryAxis = {
      kind: 'band',
      labels: bandOffset > 0 || v1 < n - 1 ? labels.slice(v0, v1 + 1) : labels,
      paddingInner: spec.bar?.categoryGap ?? (hasBars ? 0.3 : 0),
      paddingOuter: hasBars ? 0.15 : 0.5,
      ...(bandOffset ? { offset: bandOffset } : {}),
      ...(spec.x.hidden ? { hidden: true } : {}),
      ...(spec.x.maxLabelWidth !== undefined ? { maxLabelWidth: spec.x.maxLabelWidth } : {}),
      maxLines: spec.x.maxLines ?? (spec.x.type === 'category' ? 2 : 1),
    };
  } else {
    const [e0, e1] = n > 0 ? [xs[0] as number, xs[n - 1] as number] : [Number.NaN, Number.NaN];
    const full: Extent =
      Number.isFinite(e0) && Number.isFinite(e1)
        ? e0 === e1
          ? [e0 - 1, e1 + 1]
          : [e0, e1]
        : [0, 1];
    const settledDomain = spec.x.domain ?? full;
    const domain = view?.x ?? settledDomain;
    const ticks = view?.x ? { tickDomain: settledDomain } : {};
    categoryAxis =
      spec.x.type === 'time'
        ? {
            kind: 'time',
            domain,
            ...ticks,
            utc: spec.x.utc ?? false,
            ...(spec.x.format ? { format: spec.x.format } : {}),
            ...(spec.x.hidden ? { hidden: true } : {}),
            ...(spec.x.tickCount !== undefined ? { tickCount: spec.x.tickCount } : {}),
          }
        : {
            kind: 'linear',
            domain,
            ...ticks,
            ...(spec.x.format ? { format: spec.x.format } : {}),
            ...(spec.x.hidden ? { hidden: true } : {}),
            ...(spec.x.tickCount !== undefined ? { tickCount: spec.x.tickCount } : {}),
          };
  }

  const frame = computeCartesianFrame({
    width: spec.width,
    height: spec.height,
    x: horizontal ? valueAxis('y') : categoryAxis,
    y: horizontal ? categoryAxis : valueAxis('y'),
    ...(usesY2 && !horizontal ? { y2: valueAxis('y2') } : {}),
    ...(spec.padding ? { padding: spec.padding } : {}),
    ...(view?.labelWidths ? { labelWidths: view.labelWidths } : {}),
    fontSize,
    locale,
  });

  const catScale = horizontal ? frame.y : frame.x;
  const valScale = (horizontal ? frame.x : frame.y) as LinearScale | LogScale;
  const scaleFor = (s: CartesianSeriesSpec): LinearScale | LogScale =>
    s.axis === 'y2' && frame.y2 ? frame.y2 : valScale;
  const bandScale = isBandScale(catScale) ? (catScale as BandScale) : null;

  const catPos = (p: number): number =>
    bandScale ? bandScale.center(p - bandOffset) : (catScale as LinearScale).map(xs[p] as number);
  const indexAt = (pixel: number): number => {
    if (n === 0) return -1;
    const p = bandScale
      ? bandScale.invert(pixel) + bandOffset
      : nearestIndex(xs, (catScale as LinearScale).invert(pixel));
    return Math.min(v1, Math.max(v0, p));
  };

  // ---- 5. Bar geometry ---------------------------------------------------------------------
  const barSeries = series
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.type === 'bar' && drawnOf(s));
  const slotKeys: string[] = [];
  /** Slot weight: the largest presence among its series (a slot being hidden narrows). */
  const slotWeights: number[] = [];
  const slotOf = new Map<number, number>();
  for (const { s, i } of barSeries) {
    const key = s.stack ? `stack:${s.stack}` : `series:${s.id}`;
    let slot = slotKeys.indexOf(key);
    if (slot < 0) {
      slot = slotKeys.length;
      slotKeys.push(key);
      slotWeights.push(0);
    }
    slotWeights[slot] = Math.max(slotWeights[slot] as number, weightOf(s));
    slotOf.set(i, slot);
  }
  const gap = spec.bar?.gap ?? 2;
  const radius = spec.bar?.radius ?? 4;
  const maxSize = spec.bar?.maxSize ?? 24;
  const weight = slotWeights.reduce((a, b) => a + b, 0);
  const slots = Math.max(1, weight);
  const bw = bandScale ? bandScale.bandwidth : 0;
  const barSize = Math.max(1, Math.min(maxSize, (bw - (slots - 1) * gap) / slots));
  const groupSize = weight * barSize + Math.max(0, weight - 1) * gap;
  const slotStarts: number[] = [];
  for (let k = 0, at = -groupSize / 2; k < slotWeights.length; k++) {
    slotStarts.push(at);
    at += (slotWeights[k] as number) * (barSize + gap);
  }
  const slotOffset = (slot: number) => slotStarts[slot] ?? -barSize / 2;
  const slotSize = (slot: number) => (slotWeights[slot] ?? 1) * barSize;

  const marks: Mark[] = [];
  const labels: TextMark[] = [];
  const barRects = new Map<string, RectMark>();
  const keyOf = (p: number) => (band ? `${spec.x.labels[p] ?? xs[p]}#${p}` : String(xs[p]));

  if (bandScale && barSeries.length) {
    const base0 = baselinePosition(valScale);
    // Outermost visible stacked segment per (slot, position, sign) gets the rounded end;
    // inner segments leave a surface gap.
    const outer = new Map<string, number>();
    for (const { s, i } of barSeries) {
      if (!s.stack || !visibleOf(s)) continue;
      for (let p = v0; p <= v1; p++) {
        const v = s.values[p] as number;
        if (!Number.isFinite(v) || v === 0) continue;
        outer.set(`${slotOf.get(i)}:${p}:${v > 0 ? '+' : '-'}`, i);
      }
    }
    for (const { s, i } of barSeries) {
      const scale = scaleFor(s);
      const slot = slotOf.get(i) as number;
      const size = slotSize(slot);
      const presence = weightOf(s);
      // A series being hidden is drawn, but not hit-tested or labelled.
      const counted = visibleOf(s);
      const base = s.base ? null : baselinePosition(scale);
      const wh = s.whiskers;
      if (wh) {
        // Whiskers first: one batch behind the bars.
        for (let p = v0; p <= v1; p++) {
          const a = scale.map(wh.low[p] as number);
          const b = scale.map(wh.high[p] as number);
          if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(s.values[p] as number))
            continue;
          const c = Math.round(catPos(p) + slotOffset(slot) + size / 2) + 0.5;
          marks.push({
            type: 'rule',
            key: `${s.id}|wh|${keyOf(p)}`,
            ...(horizontal ? { x1: a, x2: b, y1: c, y2: c } : { x1: c, x2: c, y1: a, y2: b }),
            stroke: s.colors?.[p] ?? s.color,
            strokeWidth: 1,
            ...(presence < 1 ? { opacity: presence } : {}),
            series: i,
            index: p,
            enter: { opacity: 0 },
          });
        }
      }
      for (let p = v0; p <= v1; p++) {
        const raw = s.values[p] as number;
        if (!Number.isFinite(raw)) continue;
        const loValue = lo[i]?.[p] ?? 0;
        // Log scales have no zero: bars start at the bottom of the axis.
        const v0p = scale.kind === 'log' && !(loValue > 0) ? scale.range[0] : scale.map(loValue);
        const v1p = scale.map(hi[i]?.[p] ?? raw);
        if (!Number.isFinite(v0p) || !Number.isFinite(v1p)) continue;
        const positive = s.base ? true : raw >= 0;
        const isOuter = !s.stack || outer.get(`${slot}:${p}:${raw >= 0 ? '+' : '-'}`) === i;
        const start = v0p;
        let end = v1p;
        if (wh && Math.abs(end - start) < 1) end = start + (end < start ? -1 : 1);
        // Surface gap between stacked segments: shorten inner segments at their far end.
        if (s.stack && !isOuter) {
          const dir = Math.sign(end - start);
          const len = Math.max(0, Math.abs(end - start) - gap);
          end = start + dir * len;
        }
        const r = s.base ? Math.min(radius, 3) : isOuter ? radius : 0;
        // Data end is "up" for positive vertical bars (smaller y), "right" for horizontal.
        let radii: CornerRadii;
        if (s.base) radii = [r, r, r, r];
        else if (horizontal) radii = positive ? [0, r, r, 0] : [r, 0, 0, r];
        else radii = positive ? [r, r, 0, 0] : [0, 0, r, r];
        const along = catPos(p) + slotOffset(slot);
        const key = `${s.id}|${keyOf(p)}`;
        const color = s.colors?.[p] ?? s.color;
        const grow = base ?? (s.base ? start : base0);
        const rect: RectMark = horizontal
          ? {
              type: 'rect',
              key,
              x: Math.min(start, end),
              y: along,
              width: Math.abs(end - start),
              height: size,
              radius: radii,
              fill: color,
              ...(presence < 1 ? { opacity: presence } : {}),
              series: i,
              index: p,
              enter: { x: grow, width: 0 },
            }
          : {
              type: 'rect',
              key,
              x: along,
              y: Math.min(start, end),
              width: size,
              height: Math.abs(end - start),
              radius: radii,
              fill: color,
              ...(presence < 1 ? { opacity: presence } : {}),
              series: i,
              index: p,
              enter: { y: grow, height: 0 },
            };
        marks.push(rect);
        if (counted) barRects.set(`${i}:${p}`, rect);

        if (spec.barLabels && !s.stack && counted && presence >= 1) {
          const shown = s.display ? (s.display[p] as number) : raw;
          const text = spec.labelFormat ? spec.labelFormat(shown, i) : String(shown);
          const tw = estimateTextWidth(text, fontSize);
          if (horizontal) {
            const outside = positive ? rect.x + rect.width + 6 : rect.x - 6;
            const room = positive
              ? frame.plot.x + frame.plot.width - outside
              : outside - frame.plot.x;
            const inside = tw + 12 <= rect.width;
            if (room >= tw || !inside) {
              labels.push({
                key: `lbl|${key}`,
                x: outside,
                y: along + barSize / 2,
                text,
                anchor: positive ? 'start' : 'end',
                baseline: 'middle',
                tone: 'primary',
              });
            } else {
              labels.push({
                key: `lbl|${key}`,
                x: positive ? rect.x + rect.width - 6 : rect.x + 6,
                y: along + barSize / 2,
                text,
                anchor: positive ? 'end' : 'start',
                baseline: 'middle',
                fill: onFillColor(color),
                fontWeight: 600,
              });
            }
          } else if (tw <= barSize + 24) {
            labels.push({
              key: `lbl|${key}`,
              x: along + barSize / 2,
              y: positive ? rect.y - 6 : rect.y + rect.height + 6,
              text,
              anchor: 'middle',
              baseline: positive ? 'auto' : 'hanging',
              tone: 'primary',
            });
          }
        }
      }
    }
  }

  // ---- 6. Lines and areas ------------------------------------------------------------------
  const plotPixels = horizontal ? frame.plot.height : frame.plot.width;
  const threshold =
    spec.downsample === false
      ? Number.POSITIVE_INFINITY
      : (spec.downsample?.threshold ?? Math.max(64, Math.round(plotPixels * 2)));
  const method = spec.downsample ? (spec.downsample.method ?? 'lttb') : 'lttb';
  const count = v1 - v0 + 1;
  // The bucket grid follows the drawn x span, so a pan keeps every bucket.
  const xDomain = (catScale as LinearScale).domain as Extent | undefined;
  const span = !band && xDomain ? Math.abs(xDomain[1] - xDomain[0]) : undefined;

  // Shared indices for stacked areas so boundaries stay aligned after downsampling.
  const sharedIdx = new Map<string, Uint32Array>();
  let all: Uint32Array | null = null;
  const indicesFor = (i: number): Uint32Array => {
    const s = series[i] as CartesianSeriesSpec;
    if (count <= threshold || band) {
      if (!all) {
        all = new Uint32Array(Math.max(0, count));
        for (let k = 0; k < all.length; k++) all[k] = v0 + k;
      }
      return all;
    }
    const key = s.stack ? `stack:${s.stack}` : `s:${i}`;
    const cached = sharedIdx.get(key);
    if (cached) return cached;
    const idx = decimated(xs, hi[i] as Float64Array, v0, v1, {
      threshold,
      method,
      ...(span !== undefined ? { span } : {}),
    });
    sharedIdx.set(key, idx);
    return idx;
  };

  const dotSize = spec.dotSize ?? 8;
  series.forEach((s, i) => {
    if (s.type === 'bar' || !drawnOf(s) || n === 0) return;
    const scale = scaleFor(s);
    const presence = weightOf(s);
    const fade = presence < 1 ? { opacity: presence } : {};
    const idx = indicesFor(i);
    const m = idx.length;
    const px = new Float64Array(m);
    const py = new Float64Array(m);
    const h = hi[i] as Float64Array;
    for (let k = 0; k < m; k++) {
      const p = idx[k] as number;
      px[k] = catPos(p);
      py[k] = scale.map(h[p] as number);
    }
    const [cx, cy] = horizontal ? [py, px] : [px, py];
    const curve = s.curve ?? 'monotone';
    const base = baselinePosition(scale);

    if (s.type === 'area') {
      let y0: Float64Array | number = base;
      if (s.stack || s.base) {
        const l = lo[i] as Float64Array;
        y0 = new Float64Array(m);
        for (let k = 0; k < m; k++) y0[k] = scale.map(l[idx[k] as number] as number);
      }
      let top = base;
      let bottom = base;
      for (let k = 0; k < m; k++) {
        const v = py[k] as number;
        if (v < top) top = v;
        if (v > bottom) bottom = v;
      }
      const fill =
        (s.fill ?? 'gradient') === 'gradient'
          ? areaGradient(
              s.color,
              horizontal ? 0 : top,
              horizontal ? 0 : base,
              horizontal ? 0 : bottom,
              s.stack ? 0.3 : 0.24,
              s.stack ? 0.12 : 0,
            )
          : s.color;
      const enterY = new Float64Array(m).fill(typeof y0 === 'number' ? y0 : Number.NaN);
      if (typeof y0 !== 'number') enterY.set(y0);
      marks.push({
        type: 'area',
        key: `${s.id}|area`,
        xs: cx,
        y1s: cy,
        y0s: y0,
        curve,
        fill,
        ...(s.fill === 'solid' ? { fillOpacity: s.fillOpacity ?? 0.14 } : {}),
        ...fade,
        series: i,
        enter: { y1s: enterY },
      });
    }
    marks.push({
      type: 'line',
      key: `${s.id}|line`,
      xs: cx,
      ys: cy,
      curve,
      stroke: s.color,
      strokeWidth: s.strokeWidth ?? 2,
      ...(s.dash ? { dash: s.dash } : {}),
      ...fade,
      series: i,
      enter: { ys: new Float64Array(m).fill(base) },
    });

    // Dots: every point when requested, otherwise isolated points (between gaps) only.
    const dx: number[] = [];
    const dy: number[] = [];
    const di: number[] = [];
    for (let k = 0; k < m; k++) {
      if (!Number.isFinite(py[k] as number)) continue;
      const isolated =
        (k === 0 || !Number.isFinite(py[k - 1] as number)) &&
        (k === m - 1 || !Number.isFinite(py[k + 1] as number));
      if (s.dots || isolated) {
        dx.push(cx[k] as number);
        dy.push(cy[k] as number);
        di.push(idx[k] as number);
      }
    }
    if (dx.length) {
      marks.push({
        type: 'symbol',
        key: `${s.id}|dots`,
        xs: Float64Array.from(dx),
        ys: Float64Array.from(dy),
        indices: Uint32Array.from(di),
        size: dotSize,
        shape: s.symbol ?? 'circle',
        fill: s.color,
        stroke: 'var(--jc-bg)',
        strokeWidth: 4,
        ...fade,
        series: i,
        enter: { size: 0 },
      });
    }
  });

  // ---- 7. Queries --------------------------------------------------------------------------
  const plot = frame.plot;
  const point = (si: number, p: number) => {
    const s = series[si];
    if (!s || p < 0 || p >= n) return null;
    const scale = scaleFor(s);
    const v = (hi[si] as Float64Array)[p] as number;
    if (!Number.isFinite(v) || !Number.isFinite(s.values[p] as number)) return null;
    let along = catPos(p);
    if (s.type === 'bar' && bandScale) {
      const slot = slotOf.get(si) ?? 0;
      along += slotOffset(slot) + slotSize(slot) / 2;
    }
    const val = scale.map(v);
    if (!Number.isFinite(val)) return null;
    return horizontal ? { x: val, y: along } : { x: along, y: val };
  };

  const hitTest = (
    x: number,
    y: number,
    mode: 'shared' | 'item' = 'shared',
  ): CartesianHit | null => {
    if (n === 0) return null;
    const tol = 8;
    if (
      x < plot.x - tol ||
      x > plot.x + plot.width + tol ||
      y < plot.y - tol ||
      y > plot.y + plot.height + tol
    )
      return null;
    const along = horizontal ? y : x;
    let p: number;
    if (bandScale) p = bandScale.invert(along) + bandOffset;
    else {
      const value = (catScale as LinearScale).invert(along);
      p = nearestIndex(xs, value);
    }
    if (p < v0 || p > v1 || p < 0) return null;
    if (mode === 'shared') return { position: p, series: NO_SERIES };
    // Item mode: the bar under the pointer, or the nearest series value.
    let best = NO_SERIES;
    let bestD = Number.POSITIVE_INFINITY;
    series.forEach((s, si) => {
      if (!visibleOf(s)) return;
      if (s.type === 'bar') {
        const r = barRects.get(`${si}:${p}`);
        if (!r) return;
        const inside =
          x >= r.x - 2 && x <= r.x + r.width + 2 && y >= r.y - 2 && y <= r.y + r.height + 2;
        const d = inside
          ? 0
          : horizontal
            ? Math.abs(y - (r.y + r.height / 2)) + 1000
            : Math.abs(x - (r.x + r.width / 2)) + 1000;
        if (d < bestD) {
          bestD = d;
          best = si;
        }
        return;
      }
      const pt = point(si, p);
      if (!pt) return;
      const d = horizontal ? Math.abs(pt.x - x) : Math.abs(pt.y - y);
      if (d < bestD) {
        bestD = d;
        best = si;
      }
    });
    return { position: p, series: best };
  };

  return {
    frame,
    marks,
    labels,
    orientation,
    band,
    length: n,
    visible: [v0, v1],
    domains,
    lo,
    hi,
    point,
    position: catPos,
    indexAt,
    bandRect(p) {
      if (!bandScale || p < v0 || p > v1) return null;
      const start = bandScale.position(p - bandOffset) - (bandScale.step - bandScale.bandwidth) / 2;
      return horizontal
        ? { x: plot.x, y: start, width: plot.width, height: bandScale.step }
        : { x: start, y: plot.y, width: bandScale.step, height: plot.height };
    },
    hitTest,
    barRect: (si, p) => barRects.get(`${si}:${p}`) ?? null,
  };
}

/** The last decimation of a column: reused while the window and the grid stay the same. */
interface DecimationCache {
  xs: Float64Array;
  v0: number;
  v1: number;
  threshold: number;
  method: DownsampleMethod;
  width: number;
  result: Uint32Array;
}
const decimations = new WeakMap<Float64Array, DecimationCache>();

/**
 * `decimate` with a per-column cache: frames that only move the value axes, fade a series
 * or re-render (hover, tooltips) reuse the indices instead of scanning the window again.
 * The cache is keyed by the column object, so new data (a new column) never sees stale
 * indices, and the entry goes with the column.
 */
function decimated(
  xs: Float64Array,
  ys: Float64Array,
  v0: number,
  v1: number,
  options: { threshold: number; method: DownsampleMethod; span?: number },
): Uint32Array {
  const width =
    options.span === undefined ? Number.NaN : decimationWidth(options.span, options.threshold);
  const c = decimations.get(ys);
  if (
    c &&
    c.xs === xs &&
    c.v0 === v0 &&
    c.v1 === v1 &&
    c.threshold === options.threshold &&
    c.method === options.method &&
    Object.is(c.width, width)
  )
    return c.result;
  const result = decimate(xs, ys, v0, v1, options);
  decimations.set(ys, {
    xs,
    v0,
    v1,
    threshold: options.threshold,
    method: options.method,
    width,
    result,
  });
  return result;
}

/**
 * Value extent of the x dimension (for zoom bounds).
 *
 * @internal
 */
export function xExtent(values: Float64Array): Extent {
  return extent(values);
}
