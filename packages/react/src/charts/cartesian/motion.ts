import {
  interpolateArray,
  isBandScale,
  type AnyScale,
  type AxisTick,
  type CartesianFrame,
  type Extent,
} from '@startupjafari/charts-core';
import {
  carryCategories,
  carryValues,
  createDomainMotion,
  createMotion,
  createTickFlow,
  type CartesianSeriesSpec,
  type CartesianView,
  type DomainMotion,
  type Motion,
  type MotionTiming,
  type TickFlow,
} from '@startupjafari/charts-core/internal';

/** Where the values of a series sit along x: sorted x values, or category labels. */
export type ValuePositions =
  { kind: 'continuous'; values: Float64Array } | { kind: 'category'; labels: readonly string[] };

/** What a cartesian chart settles on in this render. */
export interface MotionTargets {
  /** Settled continuous x domain; `null` on band axes. */
  x: Extent | null;
  /** The x domain follows a pointer (drag, pinch, trackpad): it moves without animation. */
  xInstant: boolean;
  y: Extent;
  yLog: boolean;
  y2: Extent | null;
  y2Log: boolean;
  series: readonly CartesianSeriesSpec[];
  positions: ValuePositions;
}

/** The chart as drawn at a frame. */
export interface MotionState {
  /** Drawn domains while they animate; `undefined` once settled. */
  view: CartesianView | undefined;
  /** Series as drawn (presence, values in flight); the targets themselves once settled. */
  series: readonly CartesianSeriesSpec[];
}

/**
 * Motion of a cartesian chart: what animates are its parameters, not its marks — the
 * x domain, the value domains, every series' presence and, after a data change, the values
 * themselves. The marks are laid out again at every frame from the parameters as they are at
 * that frame, so points stay on their x while the view moves and the axes move with the data.
 *
 * Every parameter is a redirectable `Motion`: a new target (a drag, the next wheel step, the
 * next data update) continues from where the parameter is, with its momentum.
 */
export interface CartesianMotion {
  /** Sets this render's targets; returns what to draw at `now`. */
  update(targets: MotionTargets, timing: MotionTiming | null, now: number): MotionState;
  /**
   * Sets the label column widths a layout needs (`frame.labelWidths`); returns the widths to
   * draw while they move (`null` once settled), so the plot edge glides instead of jumping
   * when the value labels get wider or narrower.
   */
  labels(
    settled: CartesianFrame['labelWidths'],
    timing: MotionTiming | null,
    now: number,
  ): { left: number; right: number } | null;
  /** The frame with axis ticks flowing (fading in and out) with the drawn scales. */
  ticks(frame: CartesianFrame, timing: MotionTiming | null, now: number): CartesianFrame;
  moving(now: number): boolean;
  stamp(now: number): void;
}

interface Columns {
  values: Float64Array;
  base: Float64Array | undefined;
}

type AxisKey = 'x' | 'y' | 'y2';

function domainMotion(
  motion: DomainMotion | null,
  target: Extent,
  timing: MotionTiming | null,
  log: boolean,
): DomainMotion {
  if (!motion) return createDomainMotion(target, log);
  motion.set(target, timing, log);
  return motion;
}

function sameArray(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

export function createCartesianMotion(): CartesianMotion {
  let x: DomainMotion | null = null;
  let y: DomainMotion | null = null;
  let y2: DomainMotion | null = null;
  const presence = new Map<string, Motion>();
  /** Values in flight after a data change: start values carried onto the new positions. */
  let morph: { progress: Motion; from: Map<string, Columns> } | null = null;
  /** The settled data of the last update. */
  let data: { columns: Map<string, Columns>; positions: ValuePositions } | null = null;
  let widths: { left: Motion; right: Motion } | null = null;
  const flows = new Map<AxisKey, { flow: TickFlow; kind: AnyScale['kind'] }>();
  /** Ticks of the last frame; `settled`: no tick was fading (the result holds at any time). */
  let ticked: { frame: CartesianFrame; result: CartesianFrame; settled: boolean } | null = null;

  /** Values of a series as drawn at `now` (the last settled ones unless a morph runs). */
  const drawn = (id: string, settled: Columns, now: number): Columns => {
    const from = morph?.from.get(id);
    if (!morph || !from) return settled;
    const t = morph.progress.value(now);
    return {
      values: interpolateArray(from.values, settled.values, t),
      base: from.base && settled.base ? interpolateArray(from.base, settled.base, t) : settled.base,
    };
  };

  /** Carries a column from the old positions onto the new ones (null: no common axis). */
  const carry = (
    ys: Float64Array,
    from: ValuePositions,
    to: ValuePositions,
    enter: number,
  ): Float64Array | null => {
    if (from.kind === 'continuous' && to.kind === 'continuous')
      return carryValues(from.values, ys, to.values);
    if (from.kind === 'category' && to.kind === 'category')
      return carryCategories(from.labels, ys, to.labels, enter);
    return null;
  };

  /** Starts animating values from what is drawn now to the new data (`null`: nothing moves). */
  const startMorph = (
    series: readonly CartesianSeriesSpec[],
    positions: ValuePositions,
    timing: MotionTiming,
    now: number,
  ) => {
    if (!data) return null;
    const from = new Map<string, Columns>();
    let moves = false;
    for (const s of series) {
      const old = data.columns.get(s.id);
      if (!old) continue;
      const shown = drawn(s.id, old, now);
      // New categories grow bars from the baseline; lines and areas appear at their value.
      const enter = s.type === 'bar' ? 0 : Number.NaN;
      const values = carry(shown.values, data.positions, positions, enter);
      if (!values) continue;
      const base =
        shown.base && s.base
          ? (carry(shown.base, data.positions, positions, Number.NaN) ?? undefined)
          : undefined;
      if (!sameArray(values, s.values) || (base && s.base && !sameArray(base, s.base))) {
        moves = true;
      }
      from.set(s.id, { values, base });
    }
    if (!moves) return null;
    const progress = createMotion(0);
    progress.set(1, timing);
    return { progress, from };
  };

  const flowing = (now: number) => {
    let any = false;
    for (const { flow } of flows.values()) if (flow.moving(now)) any = true;
    return any;
  };

  return {
    update(targets, timing, now) {
      const started = data !== null;

      // Domains.
      x = targets.x ? domainMotion(x, targets.x, targets.xInstant ? null : timing, false) : null;
      y = domainMotion(y, targets.y, timing, targets.yLog);
      y2 = targets.y2 ? domainMotion(y2, targets.y2, timing, targets.y2Log) : null;

      // Data: values move point by point along x when the data changes.
      const columns = new Map<string, Columns>();
      for (const s of targets.series) columns.set(s.id, { values: s.values, base: s.base });
      if (data) {
        let changed = false;
        for (const [id, c] of columns) {
          const old = data.columns.get(id);
          if (!old || old.values !== c.values || old.base !== c.base) changed = true;
        }
        // Comparing positions is O(n): only needed when every column is the same.
        if (!changed && data.positions !== targets.positions)
          changed = !samePositions(data.positions, targets.positions);
        if (changed) {
          morph =
            timing && morphable(targets.series)
              ? startMorph(targets.series, targets.positions, timing, now)
              : null;
          data = { columns, positions: targets.positions };
        }
      } else data = { columns, positions: targets.positions };
      // Without timing (resize, reduced motion, heavy scene) values jump like everything else.
      if (morph && (!timing || !morph.progress.moving(now))) morph = null;

      // Presence: hidden series fade out (and leave their stack and bar slot), shown ones in.
      for (const s of targets.series) {
        const target = s.visible === false ? 0 : 1;
        let p = presence.get(s.id);
        if (!p) {
          p = createMotion(started && timing ? 0 : target);
          presence.set(s.id, p);
        }
        p.set(target, timing);
      }
      if (presence.size > targets.series.length) {
        const ids = new Set(targets.series.map((s) => s.id));
        for (const id of [...presence.keys()]) if (!ids.has(id)) presence.delete(id);
      }

      const view: CartesianView = {};
      if (x?.moving(now)) view.x = x.value(now);
      if (y.moving(now)) view.y = y.value(now);
      if (y2?.moving(now)) view.y2 = y2.value(now);
      if (widths && (widths.left.moving(now) || widths.right.moving(now)))
        view.labelWidths = { left: widths.left.value(now), right: widths.right.value(now) };

      let series = targets.series;
      const fading = targets.series.some((s) => presence.get(s.id)?.moving(now));
      if (morph || fading) {
        series = targets.series.map((s) => {
          const out: CartesianSeriesSpec = { ...s };
          const p = presence.get(s.id);
          if (p?.moving(now)) out.presence = p.value(now);
          const c = columns.get(s.id);
          if (morph && c) {
            const shown = drawn(s.id, c, now);
            out.values = shown.values;
            if (shown.base) out.base = shown.base;
          }
          return out;
        });
      }
      return { view: view.x || view.y || view.y2 || view.labelWidths ? view : undefined, series };
    },

    labels(settled, timing, now) {
      if (!widths) {
        widths = { left: createMotion(settled.left), right: createMotion(settled.right) };
        return null;
      }
      widths.left.set(settled.left, timing);
      widths.right.set(settled.right, timing);
      const moving = widths.left.moving(now) || widths.right.moving(now);
      return moving ? { left: widths.left.value(now), right: widths.right.value(now) } : null;
    },

    ticks(frame, timing, now) {
      // A result drawn mid-fade is stale once the fade ends, even if the frame is the same.
      if (ticked?.frame === frame && ticked.settled && !flowing(now)) return ticked.result;
      const { plot } = frame;
      const across: [number, number] = [plot.x, plot.x + plot.width];
      const along: [number, number] = [plot.y, plot.y + plot.height];
      const flow = (
        key: AxisKey,
        scale: AnyScale | null,
        ticks: AxisTick[],
        range: [number, number],
      ): AxisTick[] => {
        if (!scale || isBandScale(scale)) {
          flows.delete(key);
          return ticks;
        }
        let entry = flows.get(key);
        if (!entry || entry.kind !== scale.kind) {
          entry = { flow: createTickFlow(), kind: scale.kind };
          flows.set(key, entry);
        }
        entry.flow.update(ticks, timing);
        return entry.flow.at(now, (v) => scale.map(v), range);
      };
      const result: CartesianFrame = {
        ...frame,
        xTicks: flow('x', frame.x, frame.xTicks, across),
        yTicks: flow('y', frame.y, frame.yTicks, along),
        y2Ticks: flow('y2', frame.y2, frame.y2Ticks, along),
      };
      ticked = { frame, result, settled: !flowing(now) };
      return result;
    },

    moving(now) {
      let any = false;
      if (x?.moving(now)) any = true;
      if (y?.moving(now)) any = true;
      if (y2?.moving(now)) any = true;
      if (morph?.progress.moving(now)) any = true;
      if (widths?.left.moving(now)) any = true;
      if (widths?.right.moving(now)) any = true;
      for (const p of presence.values()) if (p.moving(now)) any = true;
      if (flowing(now)) any = true;
      return any;
    },

    stamp(now) {
      x?.stamp(now);
      y?.stamp(now);
      y2?.stamp(now);
      morph?.progress.stamp(now);
      widths?.left.stamp(now);
      widths?.right.stamp(now);
      for (const p of presence.values()) p.stamp(now);
      for (const { flow } of flows.values()) flow.stamp(now);
    },
  };
}

/**
 * Most values a data change morphs (positions × series). A morph re-reads every value at
 * every frame (and re-stacks and re-decimates the series); above this the new data is
 * drawn at once, like a resize. Domains, ticks and series presence still animate.
 */
export const MORPH_LIMIT = 250_000;

function morphable(series: readonly CartesianSeriesSpec[]): boolean {
  let total = 0;
  for (const s of series) total += s.values.length;
  return total <= MORPH_LIMIT;
}

function samePositions(a: ValuePositions, b: ValuePositions): boolean {
  if (a.kind === 'continuous' && b.kind === 'continuous') return sameArray(a.values, b.values);
  if (a.kind === 'category' && b.kind === 'category')
    return a.labels.length === b.labels.length && a.labels.every((l, i) => l === b.labels[i]);
  return false;
}
