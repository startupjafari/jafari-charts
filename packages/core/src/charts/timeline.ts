import { onFillColor } from '../color/color';
import { formatNumber, MISSING_VALUE } from '../formatting/number';
import { estimateTextWidth } from '../formatting/text';
import type { CornerRadii } from '../geometry/shapes';
import { computeCartesianFrame, type CartesianFrame } from '../layout/cartesian';
import type { BandScale } from '../scales/band';
import type { TimeScale } from '../scales/time';
import type { Mark, PolygonMark, RectMark, SymbolMark, TextMark } from '../scene/marks';
import type { Extent, Margins } from '../types';

// ---------------------------------------------------------------------------------------------
// Timeline / Gantt: tasks with a start and an end on a time axis, in lanes (rows). Laid out on
// the shared cartesian frame (time x axis, band y axis of lanes).
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface TimelineTasks {
  /** Start times (ms). Tasks with a non-finite start are skipped. */
  start: Float64Array;
  /** End times (ms). An end at or before the start (or missing) makes a milestone. */
  end: Float64Array;
  /** Lane (row) index of every task, into `TimelineSpec.lanes`. */
  lane: ArrayLike<number>;
  /** Sub-row inside the lane (see `packTimelineRows`); default 0. */
  row?: ArrayLike<number>;
  /** Fill of every task (any CSS colour). */
  color: readonly string[];
  /** Completed share, 0–1 (NaN: no progress shown). */
  progress?: Float64Array;
  /** Text drawn inside (or after) the bar. */
  label?: readonly string[];
  /** Hidden tasks are not drawn, hit-tested or connected (legend toggles). */
  hidden?: ArrayLike<boolean>;
  /** Legend group of every task (`Mark.series`, used to dim and highlight). */
  group?: ArrayLike<number>;
}

/** @internal */
export interface TimelineSpec {
  width: number;
  height: number;
  tasks: TimelineTasks;
  /** Lane labels, top to bottom. */
  lanes: readonly string[];
  /** Number of sub-rows of every lane (default 1). */
  rows?: ArrayLike<number>;
  /** Dependencies as `[from, to]` task indices: an arrow from the end of `from` to the start of `to`. */
  dependencies?: readonly (readonly [number, number])[];
  x?: {
    /** Visible time domain (zoom); clamped to `model.bounds`. */
    domain?: Extent;
    utc?: boolean;
    format?: (value: number) => string;
    tickCount?: number;
    hidden?: boolean;
  };
  y?: { hidden?: boolean; maxLabelWidth?: number; maxLines?: number };
  /** Largest bar thickness, px (default 22). */
  barSize?: number;
  /** Space between lanes as a fraction of the lane step (default 0.3). */
  laneGap?: number;
  /** Corner radius, px (default 4). */
  radius?: number;
  /** Task labels: inside the bar when they fit, else after it when there is room (`'auto'`). */
  labels?: false | 'inside' | 'auto';
  padding?: Partial<Margins>;
  fontSize?: number;
  locale?: string;
}

/** @internal */
export type TimelineStep = 'next' | 'prev' | 'first' | 'last' | 'up' | 'down';

/** Geometry of a drawn task. */
interface TaskBox {
  x0: number;
  x1: number;
  y: number;
  height: number;
  milestone: boolean;
}

/** @internal */
export interface TimelineModel {
  frame: CartesianFrame;
  marks: Mark[];
  labels: TextMark[];
  /** Full time extent of the tasks (with a little room at both ends): the zoom bounds. */
  bounds: Extent;
  /** Number of drawn tasks. */
  count: number;
  /** Pixel box of a drawn task (milestones: a square around the diamond), or null. */
  box(task: number): { x: number; y: number; width: number; height: number } | null;
  /** Anchor of a task's tooltip: top centre of its visible part. */
  point(task: number): { x: number; y: number } | null;
  /** Task under a pixel position, or -1. */
  hitTest(x: number, y: number): number;
  /** Keyboard navigation over drawn tasks: lane by lane in start order; up/down change lanes. */
  step(task: number, direction: TimelineStep): number;
  /** Marks redrawn on top for an active task. */
  activeMarks(task: number): Mark[];
}

/**
 * Packs tasks that overlap in time into sub-rows of their lane (greedy interval partitioning:
 * in start order, each task takes the first sub-row free at its start). Returns the sub-row of
 * every task and the number of sub-rows of every lane (at least 1).
 *
 * @internal
 */
export function packTimelineRows(
  start: ArrayLike<number>,
  end: ArrayLike<number>,
  lane: ArrayLike<number>,
  laneCount: number,
): { row: Uint32Array; rows: Uint32Array } {
  const n = start.length;
  const row = new Uint32Array(n);
  const rows = new Uint32Array(Math.max(0, laneCount)).fill(1);
  const order = Array.from({ length: n }, (_, i) => i)
    .filter((i) => Number.isFinite(start[i] as number))
    .sort((a, b) => (start[a] as number) - (start[b] as number) || a - b);
  const ends: number[][] = Array.from({ length: Math.max(0, laneCount) }, () => []);
  for (const i of order) {
    const l = lane[i] as number;
    const free = ends[l];
    if (!free) continue;
    const s = start[i] as number;
    const e = Math.max(s, Number.isFinite(end[i] as number) ? (end[i] as number) : s);
    let r = free.findIndex((last) => last <= s);
    if (r < 0) {
      r = free.length;
      free.push(e);
    } else free[r] = e;
    row[i] = r;
    rows[l] = Math.max(rows[l] as number, free.length);
  }
  return { row, rows };
}

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/**
 * Length of a task in the largest whole unit that fits: days, hours or minutes ("4.5 days",
 * "3 hr", "15 min" in the locale's short unit names).
 *
 * @internal
 */
export function formatTimelineDuration(ms: number, locale = 'en'): string {
  if (!Number.isFinite(ms) || ms < 0) return MISSING_VALUE;
  const [unit, size] = ms >= DAY ? ['day', DAY] : ms >= HOUR ? ['hour', HOUR] : ['minute', MINUTE];
  return formatNumber(ms / size, {
    locale,
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  });
}

/** Full extent of the tasks with 3% room at both ends (a day around a single instant). */
function taskBounds(start: Float64Array, end: Float64Array): Extent {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < start.length; i++) {
    const s = start[i] as number;
    if (!Number.isFinite(s)) continue;
    const e = Number.isFinite(end[i] as number) ? Math.max(s, end[i] as number) : s;
    if (s < lo) lo = s;
    if (e > hi) hi = e;
  }
  if (!Number.isFinite(lo)) {
    const now = Date.UTC(2026, 0, 1);
    return [now, now + 86_400_000];
  }
  const pad = hi > lo ? (hi - lo) * 0.03 : 43_200_000;
  return [lo - pad, hi + pad];
}

const ARROW = 5;

/** @internal */
export function buildTimelineModel(spec: TimelineSpec): TimelineModel {
  const { tasks, lanes } = spec;
  const fontSize = spec.fontSize ?? 11;
  const locale = spec.locale ?? 'en';
  const n = tasks.start.length;
  const bounds = taskBounds(tasks.start, tasks.end);
  let domain: Extent = bounds;
  const d = spec.x?.domain;
  if (d && Number.isFinite(d[0]) && Number.isFinite(d[1]) && d[1] > d[0])
    domain = [Math.max(bounds[0], d[0]), Math.min(bounds[1], d[1])];
  if (!(domain[1] > domain[0])) domain = bounds;

  const frame = computeCartesianFrame({
    width: spec.width,
    height: spec.height,
    x: {
      kind: 'time',
      domain,
      utc: spec.x?.utc ?? false,
      ...(spec.x?.format ? { format: spec.x.format } : {}),
      ...(spec.x?.tickCount !== undefined ? { tickCount: spec.x.tickCount } : {}),
      ...(spec.x?.hidden ? { hidden: true } : {}),
    },
    y: {
      kind: 'band',
      labels: lanes,
      paddingInner: spec.laneGap ?? 0.3,
      paddingOuter: 0.15,
      maxLines: spec.y?.maxLines ?? 1,
      ...(spec.y?.maxLabelWidth !== undefined ? { maxLabelWidth: spec.y.maxLabelWidth } : {}),
      ...(spec.y?.hidden ? { hidden: true } : {}),
    },
    ...(spec.padding ? { padding: spec.padding } : {}),
    fontSize,
    locale,
  });
  const xs = frame.x as TimeScale;
  const band = frame.y as BandScale;
  const plot = frame.plot;
  const maxBar = spec.barSize ?? 22;
  const radius = spec.radius ?? 4;
  const subGap = 3;

  // ---- Boxes -----------------------------------------------------------------------------
  const boxes: (TaskBox | null)[] = new Array<TaskBox | null>(n).fill(null);
  const byLane: number[][] = lanes.map(() => []);
  for (let i = 0; i < n; i++) {
    const s = tasks.start[i] as number;
    const l = tasks.lane[i] as number;
    if (!Number.isFinite(s) || tasks.hidden?.[i] || l < 0 || l >= lanes.length) continue;
    const eRaw = tasks.end[i] as number;
    const e = Number.isFinite(eRaw) ? eRaw : s;
    // Outside the visible domain: not drawn.
    if (e < domain[0] || s > domain[1]) continue;
    const k = Math.max(1, (spec.rows?.[l] as number | undefined) ?? 1);
    const r = Math.min(k - 1, (tasks.row?.[i] as number | undefined) ?? 0);
    const h = Math.max(2, Math.min(maxBar, (band.bandwidth - (k - 1) * subGap) / k));
    const block = k * h + (k - 1) * subGap;
    const y = band.center(l) - block / 2 + r * (h + subGap);
    const x0 = xs.map(s);
    const milestone = !(e > s);
    const x1 = milestone ? x0 : Math.max(x0 + 2, xs.map(e));
    boxes[i] = { x0, x1, y, height: h, milestone };
    byLane[l]?.push(i);
  }
  for (const list of byLane)
    list.sort((a, b) => (tasks.start[a] as number) - (tasks.start[b] as number) || a - b);
  const order = byLane.flat();
  const rank = new Int32Array(n).fill(-1);
  order.forEach((t, k) => {
    rank[t] = k;
  });

  // ---- Marks -----------------------------------------------------------------------------
  const rects: RectMark[] = [];
  const progressRects: RectMark[] = [];
  const diamonds = new Map<string, { xs: number[]; ys: number[]; idx: number[]; size: number }>();
  const labels: TextMark[] = [];
  const labelMode = spec.labels ?? 'inside';
  const group = (i: number) => (tasks.group ? (tasks.group[i] as number) : 0);
  const taskRects = (i: number, key: string): RectMark[] => {
    const b = boxes[i] as TaskBox;
    const color = tasks.color[i] ?? 'var(--jc-series-1)';
    const width = b.x1 - b.x0;
    const p = tasks.progress?.[i];
    const hasProgress = p !== undefined && Number.isFinite(p);
    const base: RectMark = {
      type: 'rect',
      key,
      x: b.x0,
      y: b.y,
      width,
      height: b.height,
      radius: Math.min(radius, b.height / 2, width / 2),
      fill: color,
      ...(hasProgress ? { fillOpacity: 0.38 } : {}),
      series: group(i),
      index: i,
      enter: { width: 0 },
    };
    if (!hasProgress) return [base];
    const share = Math.min(1, Math.max(0, p));
    const pw = width * share;
    if (pw <= 0) return [base];
    const r = Math.min(radius, b.height / 2, pw / 2);
    const radii: CornerRadii = share >= 1 ? [r, r, r, r] : [r, 0, 0, r];
    return [
      base,
      {
        type: 'rect',
        key: `${key}|done`,
        x: b.x0,
        y: b.y,
        width: pw,
        height: b.height,
        radius: radii,
        fill: color,
        series: group(i),
        index: i,
        enter: { width: 0 },
      },
    ];
  };
  const diamondSize = (b: TaskBox) => Math.max(8, Math.min(16, b.height + 2));

  for (const i of order) {
    const b = boxes[i] as TaskBox;
    const color = tasks.color[i] ?? 'var(--jc-series-1)';
    if (b.milestone) {
      const size = diamondSize(b);
      const k = `${color}|${size}|${group(i)}`;
      const batch = diamonds.get(k) ?? { xs: [], ys: [], idx: [], size };
      batch.xs.push(b.x0);
      batch.ys.push(b.y + b.height / 2);
      batch.idx.push(i);
      diamonds.set(k, batch);
    } else {
      const [base, done] = taskRects(i, `task|${i}`);
      rects.push(base as RectMark);
      if (done) progressRects.push(done);
    }

    // Labels: inside when they fit, otherwise after the bar when there is room.
    const text = tasks.label?.[i];
    if (!text || !labelMode) continue;
    const tw = estimateTextWidth(text, fontSize);
    const cy = b.y + b.height / 2;
    const left = Math.max(b.x0, plot.x);
    const right = Math.min(b.x1, plot.x + plot.width);
    if (!b.milestone && right - left >= tw + 12 && b.height >= fontSize + 2) {
      // Over a progress bar the text crosses the pale part: use the text colour.
      const pale = Number.isFinite(tasks.progress?.[i] ?? Number.NaN);
      labels.push({
        key: `lbl|${i}`,
        x: left + 6,
        y: cy,
        text,
        anchor: 'start',
        baseline: 'middle',
        ...(pale ? { tone: 'primary' as const } : { fill: onFillColor(color) }),
        fontWeight: 500,
      });
    } else if (labelMode === 'auto') {
      const after = (b.milestone ? b.x0 + diamondSize(b) / 2 : b.x1) + 6;
      if (after >= plot.x && after + tw <= plot.x + plot.width)
        labels.push({
          key: `lbl|${i}`,
          x: after,
          y: cy,
          text,
          anchor: 'start',
          baseline: 'middle',
          tone: 'secondary',
        });
    }
  }
  // Group rects by fill so neighbouring tasks of one colour share a path.
  const byFill = (a: RectMark, b: RectMark) => String(a.fill).localeCompare(String(b.fill));
  rects.sort(byFill);
  progressRects.sort(byFill);

  // Dependencies: one polyline batch (NaN separates the arrows) and closed arrowheads.
  const marks: Mark[] = [];
  const lx: number[] = [];
  const ly: number[] = [];
  const heads: PolygonMark[] = [];
  for (const [from, to] of spec.dependencies ?? []) {
    const a = boxes[from];
    const b = boxes[to];
    if (!a || !b) continue;
    const ax = a.milestone ? a.x0 + diamondSize(a) / 2 : a.x1;
    const ay = a.y + a.height / 2;
    const bx = b.milestone ? b.x0 - diamondSize(b) / 2 : b.x0;
    const by = b.y + b.height / 2;
    const out = ax + 8;
    if (bx - ARROW - 8 >= out) {
      // Room before the successor: across, down, across.
      const mid = Math.max(out, bx - ARROW - 8);
      lx.push(ax, mid, mid, bx - ARROW);
      ly.push(ay, ay, by, by);
    } else {
      // The successor starts before the predecessor ends: go around between the rows.
      const gapY =
        by === ay
          ? ay + Math.max(a.height, b.height) / 2 + 4
          : by > ay
            ? b.y - Math.max(2, (band.step - band.bandwidth) / 2)
            : b.y + b.height + Math.max(2, (band.step - band.bandwidth) / 2);
      const back = bx - ARROW - 8;
      lx.push(ax, out, out, back, back, bx - ARROW);
      ly.push(ay, ay, gapY, gapY, by, by);
    }
    lx.push(Number.NaN);
    ly.push(Number.NaN);
    heads.push({
      type: 'polygon',
      key: `dep|${from}|${to}|head`,
      xs: Float64Array.of(bx, bx - ARROW, bx - ARROW),
      ys: Float64Array.of(by, by - ARROW * 0.7, by + ARROW * 0.7),
      closed: true,
      fill: 'var(--jc-text-muted)',
      series: -1,
      enter: { opacity: 0 },
    });
  }
  if (lx.length) {
    marks.push({
      type: 'line',
      key: 'deps',
      xs: Float64Array.from(lx),
      ys: Float64Array.from(ly),
      curve: 'linear',
      stroke: 'var(--jc-text-muted)',
      strokeWidth: 1,
      series: -1,
      enter: { opacity: 0 },
    });
  }
  marks.push(...heads, ...rects, ...progressRects);
  for (const [k, batch] of diamonds) {
    const [color] = k.split('|');
    const sym: SymbolMark = {
      type: 'symbol',
      key: `ms|${k}`,
      xs: Float64Array.from(batch.xs),
      ys: Float64Array.from(batch.ys),
      indices: Uint32Array.from(batch.idx),
      size: batch.size,
      shape: 'diamond',
      fill: color ?? 'var(--jc-series-1)',
      stroke: 'var(--jc-bg)',
      strokeWidth: 2,
      series: group(batch.idx[0] as number),
      enter: { size: 0 },
    };
    marks.push(sym);
  }

  // ---- Queries ---------------------------------------------------------------------------
  const box = (i: number) => {
    const b = boxes[i];
    if (!b) return null;
    if (b.milestone) {
      const s = diamondSize(b);
      return { x: b.x0 - s / 2, y: b.y + b.height / 2 - s / 2, width: s, height: s };
    }
    return { x: b.x0, y: b.y, width: b.x1 - b.x0, height: b.height };
  };
  const point = (i: number) => {
    const r = box(i);
    if (!r) return null;
    const a = Math.max(r.x, plot.x);
    const z = Math.min(r.x + r.width, plot.x + plot.width);
    return { x: z >= a ? (a + z) / 2 : r.x + r.width / 2, y: r.y };
  };
  const hitTest = (x: number, y: number): number => {
    if (x < plot.x - 4 || x > plot.x + plot.width + 4 || y < plot.y || y > plot.y + plot.height)
      return -1;
    const l = band.invert(y);
    const list = byLane[l];
    if (!list) return -1;
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (const i of list) {
      const r = box(i) as NonNullable<ReturnType<typeof box>>;
      const dx = x < r.x ? r.x - x : x > r.x + r.width ? x - r.x - r.width : 0;
      const dy = y < r.y ? r.y - y : y > r.y + r.height ? y - r.y - r.height : 0;
      if (dx > 4 || dy > 4) continue;
      const dist = dx + dy;
      if (dist < bestD) {
        bestD = dist;
        best = i;
      }
    }
    return best;
  };
  const step = (task: number, direction: TimelineStep): number => {
    if (!order.length) return -1;
    const k = task >= 0 && task < n ? (rank[task] as number) : -1;
    switch (direction) {
      case 'first':
        return order[0] as number;
      case 'last':
        return order[order.length - 1] as number;
      case 'next':
        return k < 0 ? (order[0] as number) : (order[Math.min(order.length - 1, k + 1)] as number);
      case 'prev':
        return k < 0 ? (order[order.length - 1] as number) : (order[Math.max(0, k - 1)] as number);
      case 'up':
      case 'down': {
        if (k < 0) return order[0] as number;
        const l = tasks.lane[task] as number;
        const dir = direction === 'down' ? 1 : -1;
        const at = tasks.start[task] as number;
        for (let m = l + dir; m >= 0 && m < lanes.length; m += dir) {
          const list = byLane[m];
          if (!list?.length) continue;
          // The task of that lane starting nearest in time.
          let best = list[0] as number;
          for (const i of list)
            if (
              Math.abs((tasks.start[i] as number) - at) <
              Math.abs((tasks.start[best] as number) - at)
            )
              best = i;
          return best;
        }
        return task;
      }
    }
  };
  const activeMarks = (i: number): Mark[] => {
    const b = boxes[i];
    if (!b) return [];
    if (b.milestone)
      return [
        {
          type: 'symbol',
          key: `active|ms|${i}`,
          xs: Float64Array.of(b.x0),
          ys: Float64Array.of(b.y + b.height / 2),
          size: diamondSize(b) + 4,
          shape: 'diamond',
          fill: tasks.color[i] ?? 'var(--jc-series-1)',
          stroke: 'var(--jc-bg)',
          strokeWidth: 2,
        },
      ];
    return taskRects(i, `active|task|${i}`).map((r) => {
      const out: RectMark = { ...r };
      delete out.enter;
      return out;
    });
  };

  return {
    frame,
    marks,
    labels,
    bounds,
    count: order.length,
    box,
    point,
    hitTest,
    step,
    activeMarks,
  };
}
