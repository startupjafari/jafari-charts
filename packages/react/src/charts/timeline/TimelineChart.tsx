import {
  formatDate,
  formatPercent,
  inferDateFormat,
  labelColumn,
  numericColumn,
  timeColumn,
  toLabel,
  type AxisValue,
  type KeysMatching,
  type NumericKey,
  type TimeScale,
} from '@startupjafari/charts-core';
import {
  buildTimelineModel,
  formatTimelineDuration,
  packTimelineRows,
  type TimelineModel,
  type TimelineTasks,
} from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, type ReactElement, type ReactNode } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import { ChartAxis } from '../../components/ChartAxis';
import { ChartGrid } from '../../components/ChartGrid';
import type { LegendOptions } from '../../components/ChartLegend';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView } from '../../components/ChartView';
import { useControllableState } from '../../hooks/useControllableState';
import { resolveOption } from '../../internal/options';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import {
  BrushOverlay,
  useZoomGestures,
  type BrushRect,
  type ZoomAxis,
} from '../../internal/useZoomGestures';
import type {
  ActiveItem,
  ChartAdapter,
  SeriesInfo,
  TooltipData,
  TooltipRow,
} from '../../providers/ChartContext';
import type { GridOptions, ZoomOptions } from '../cartesian/types';

/** Options of the time axis of a timeline. */
export interface TimelineTimeAxisOptions {
  /** Hide the axis (same as `xAxis={false}`). */
  hidden?: boolean;
  /** Desired number of ticks (a hint: ticks stay at calendar boundaries). */
  tickCount?: number;
  /** Formats tick labels (timestamps). */
  format?: (value: number) => string;
  /** Interpret and label times in UTC. */
  utc?: boolean;
  /** Draw the axis baseline. */
  line?: boolean;
  /** Axis title. */
  title?: string;
}

/** Options of the lane axis (left) of a timeline. */
export interface TimelineLaneAxisOptions {
  /** Hide the lane labels (same as `yAxis={false}`). */
  hidden?: boolean;
  /** Longest a lane label may be before it is truncated, px. */
  maxLabelWidth?: number;
  /** Axis title. */
  title?: string;
}

/** Payload of hover and click callbacks of `TimelineChart` and `GanttChart`. */
export interface TimelineTaskEvent<T> {
  /** The data row of the task. */
  datum: T;
  /** Index into `data`. */
  index: number;
  /** Start time, ms. */
  start: number;
  /** End time, ms (equal to `start` for milestones). */
  end: number;
  /** Lane label. */
  lane: string;
  /** Group (legend entry) id, or null without `groupKey`. */
  group: string | null;
}

/** Payload of `onBrush` of a timeline: the selected time range, ms. */
export interface TimelineBrushEvent {
  from: number;
  to: number;
}

type TimeKey<T> = KeysMatching<T, AxisValue | Date>;

/** Props of `TimelineChart` (and the base of `GanttChart`). */
export interface TimelineChartProps<T extends object> extends BaseChartProps {
  /** One row per task. */
  data: readonly T[];
  /** Start of each task (Date, timestamp or ISO string). */
  startKey: TimeKey<T>;
  /** End of each task; a missing end, or one at the start, makes a milestone (◆). */
  endKey?: TimeKey<T>;
  /** Name of each task (tooltip title, data table, bar label). */
  labelKey?: KeysMatching<T, string | number>;
  /**
   * Lane (row) of each task: tasks with the same value share a row, and tasks that overlap in
   * time are stacked inside it. Default: one row per task.
   */
  laneKey?: KeysMatching<T, string | number>;
  /** Group of each task: colours the tasks and adds a legend that shows and hides groups. */
  groupKey?: KeysMatching<T, string | number | boolean>;
  /** Field with a CSS colour per task (overrides the group colour). */
  colorKey?: KeysMatching<T, string>;
  /** Completed share of each task, 0–1: the done part is solid, the rest pale. */
  progressKey?: NumericKey<T>;
  /** Id of each task for `dependenciesKey` (default: `labelKey`). */
  idKey?: KeysMatching<T, string | number>;
  /** Ids of the tasks each task waits for (one id or a list): arrows from their ends. */
  dependenciesKey?: KeysMatching<T, string | number | readonly (string | number)[]>;
  /** Colour of the tasks without groups. */
  color?: string;
  /** Colours by group order (overrides the theme palette). */
  colors?: readonly string[];
  /**
   * Task names on the bars: `'inside'` when they fit (default for `TimelineChart`), `'auto'`
   * also after the bar when there is room, `false` none (default for `GanttChart`, which names
   * its rows).
   */
  labels?: boolean | 'inside' | 'auto';
  /** Largest bar thickness, px (default 22). */
  barSize?: number;
  /** Corner radius, px (default 4). */
  barRadius?: number;
  /** Space between lanes as a fraction of the lane height (default 0.3). */
  laneGap?: number;
  /** Time axis (bottom). */
  xAxis?: boolean | TimelineTimeAxisOptions;
  /** Lane labels (left). */
  yAxis?: boolean | TimelineLaneAxisOptions;
  /** Gridlines: `false` hides them (default: vertical lines at the time ticks). */
  grid?: boolean | GridOptions;
  /** Tooltip of the task under the pointer: `false` hides it. */
  tooltip?: boolean | TooltipOptions;
  /** Legend of the groups (default: shown for two or more groups). */
  legend?: boolean | LegendOptions;
  /** Formats dates in tooltips and the data table. */
  dateFormatter?: (value: number) => string;
  /** Formats task lengths (ms) in tooltips and the data table. */
  durationFormatter?: (ms: number) => string;
  /** Controlled hidden groups (ids); the legend toggles them. */
  hiddenSeries?: readonly string[];
  /** Initially hidden groups when `hiddenSeries` is not controlled. */
  defaultHiddenSeries?: readonly string[];
  /** Called when the legend shows or hides a group. */
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** Controlled emphasis of one group (others fade); `null` clears it. */
  highlightedSeries?: string | null;
  /** Controlled active task (index into `data`, `null` = none). */
  activeIndex?: number | null;
  /** Called when the active task changes (pointer, touch or keyboard). */
  onActiveIndexChange?: (index: number | null) => void;
  /** Called when the active task changes; `null` when the pointer leaves. */
  onHover?: (event: TimelineTaskEvent<T> | null) => void;
  /** Called on a click, tap or Enter on a task. */
  onClick?: (event: TimelineTaskEvent<T>) => void;
  /**
   * Zoom & pan the time axis: Ctrl/⌘ + wheel or pinch, drag to pan, `+` / `-` / `0` and
   * Shift + arrows on the focused chart.
   */
  zoom?: boolean | ZoomOptions;
  /** Controlled visible time domain (`null` = every task). */
  xDomain?: readonly [number, number] | null;
  /** Called when zooming or panning changes the time domain (`null` = every task). */
  onXDomainChange?: (domain: readonly [number, number] | null) => void;
  /** Drag to select a time range. With `zoom`, the selection zooms in. */
  brush?: boolean;
  /** Called with the selected range when a brush selection ends. */
  onBrush?: (range: TimelineBrushEvent) => void;
  /**
   * Primitives drawn above the tasks. As in horizontal bar charts, `y` is the time (value)
   * axis: `<ChartReferenceLine y={today} />` draws a vertical line.
   */
  children?: ReactNode;
}

/** Internal configuration of the timeline presets. */
interface TimelinePreset {
  kind: string;
  /** One lane per task, named by its label (Gantt). */
  lanePerTask: boolean;
  labels: false | 'inside' | 'auto';
}

const TIMELINE: TimelinePreset = { kind: 'Timeline chart', lanePerTask: false, labels: 'inside' };
const GANTT: TimelinePreset = { kind: 'Gantt chart', lanePerTask: true, labels: false };

interface Prepared {
  tasks: TimelineTasks;
  lanes: string[];
  rows: Uint32Array;
  names: string[];
  groupIds: string[];
  groupOf: Int32Array;
  dependencies: [number, number][];
  /** Predecessor names of every task. */
  waitsFor: string[][];
}

const valueOf = (d: unknown, key: string | undefined): unknown =>
  key ? (d as Record<string, unknown> | undefined)?.[key] : undefined;

function useTimeline<T extends object>(
  props: TimelineChartProps<T>,
  preset: TimelinePreset,
  hidden: ReadonlySet<string>,
): Prepared {
  const { data, startKey, endKey, labelKey, laneKey, groupKey, colorKey, progressKey } = props;
  const { idKey, dependenciesKey, color } = props;
  const colorsSig = (props.colors ?? []).join('|');
  const base = useMemo(() => {
    const n = data.length;
    const start = timeColumn(data, startKey as never);
    const end = endKey ? timeColumn(data, endKey as never) : new Float64Array(n).fill(Number.NaN);
    const names = labelKey
      ? labelColumn(data, labelKey)
      : Array.from({ length: n }, (_, i) => String(i + 1));
    // Lanes: one per task (Gantt, or no laneKey), or the distinct lane values in order.
    const lanes: string[] = [];
    const lane = new Uint32Array(n);
    if (preset.lanePerTask || !laneKey) {
      for (let i = 0; i < n; i++) {
        lane[i] = i;
        lanes.push(names[i] as string);
      }
    } else {
      const index = new Map<string, number>();
      labelColumn(data, laneKey).forEach((name, i) => {
        let l = index.get(name);
        if (l === undefined) {
          l = lanes.length;
          index.set(name, l);
          lanes.push(name === '' ? '—' : name);
        }
        lane[i] = l;
      });
    }
    const packed = packTimelineRows(start, end, lane, lanes.length);
    // Groups in order of first appearance.
    const groupIds: string[] = [];
    const groupOf = new Int32Array(n);
    if (groupKey) {
      const index = new Map<string, number>();
      labelColumn(data, groupKey).forEach((g, i) => {
        let k = index.get(g);
        if (k === undefined) {
          k = groupIds.length;
          index.set(g, k);
          groupIds.push(g);
        }
        groupOf[i] = k;
      });
    }
    const groupColors = groupIds.map((_, k) => props.colors?.[k] ?? seriesColor(k));
    const single = color ?? props.colors?.[0] ?? seriesColor(0);
    const colors = data.map((d, i) => {
      const own = valueOf(d, colorKey);
      if (typeof own === 'string' && own) return own;
      return groupKey ? (groupColors[groupOf[i] as number] as string) : single;
    });
    const progress = progressKey ? numericColumn(data, progressKey) : undefined;
    // Dependencies by id (default: the task names).
    const ids = idKey ? labelColumn(data, idKey) : names;
    const byId = new Map<string, number>();
    ids.forEach((id, i) => {
      if (!byId.has(id)) byId.set(id, i);
    });
    const dependencies: [number, number][] = [];
    const waitsFor: string[][] = data.map(() => []);
    if (dependenciesKey)
      data.forEach((d, to) => {
        const raw = valueOf(d, dependenciesKey);
        const list = Array.isArray(raw)
          ? (raw as unknown[])
          : raw === undefined || raw === null
            ? []
            : [raw];
        for (const id of list) {
          const from = byId.get(toLabel(id));
          if (from === undefined || from === to) continue;
          dependencies.push([from, to]);
          (waitsFor[to] as string[]).push(names[from] as string);
        }
      });
    return {
      start,
      end,
      names,
      lanes,
      lane,
      packed,
      groupIds,
      groupOf,
      colors,
      progress,
      dependencies,
      waitsFor,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    data,
    startKey,
    endKey,
    labelKey,
    laneKey,
    groupKey,
    colorKey,
    progressKey,
    idKey,
    dependenciesKey,
    color,
    colorsSig,
    preset,
  ]);
  return useMemo<Prepared>(() => {
    const anyHidden = hidden.size > 0 && base.groupIds.length > 0;
    const tasks: TimelineTasks = {
      start: base.start,
      end: base.end,
      lane: base.lane,
      row: base.packed.row,
      color: base.colors,
      label: base.names,
      group: base.groupOf,
      ...(base.progress ? { progress: base.progress } : {}),
      ...(anyHidden
        ? {
            hidden: Array.from(base.groupOf, (g) => hidden.has(base.groupIds[g] as string)),
          }
        : {}),
    };
    return {
      tasks,
      lanes: base.lanes,
      rows: base.packed.rows,
      names: base.names,
      groupIds: base.groupIds,
      groupOf: base.groupOf,
      dependencies: base.dependencies,
      waitsFor: base.waitsFor,
    };
  }, [base, hidden]);
}

/**
 * The engine behind `TimelineChart` and `GanttChart`: tasks from a start to an end on a time
 * axis, in lanes, with milestones, progress, dependency arrows, groups (legend), time zoom and
 * pan, tooltips, keyboard navigation and a data table. Laid out on the shared cartesian frame.
 */
function TimelineEngine<T extends object>({
  preset,
  ...props
}: TimelineChartProps<T> & { preset: TimelinePreset }): ReactElement {
  const prepHidden = useControllableState<readonly string[]>(
    props.hiddenSeries,
    props.defaultHiddenSeries ?? [],
    props.onHiddenSeriesChange as ((h: readonly string[]) => void) | undefined,
  );
  const [hiddenList, setHidden] = prepHidden;
  const hidden = useMemo(() => new Set(hiddenList), [hiddenList]);
  const prepared = useTimeline(props, preset, hidden);
  const totalRows = Array.from(prepared.rows).reduce((a, b) => a + b, 0);
  const autoHeight = Math.max(
    140,
    Math.min(640, totalRows * (preset.lanePerTask ? 30 : 26) + prepared.lanes.length * 6 + 44),
  );
  const root = useChartRoot(props, { height: autoHeight });
  const xOpts = resolveOption<TimelineTimeAxisOptions>(props.xAxis, true);
  const yOpts = resolveOption<TimelineLaneAxisOptions>(props.yAxis, true);
  const gridOpts = resolveOption<GridOptions>(props.grid, true);
  const tooltipOpts = resolveOption<TooltipOptions>(props.tooltip, true);
  const legendOpts = resolveOption<LegendOptions>(props.legend, true);
  const zoomOpts = resolveOption<ZoomOptions>(props.zoom, false);
  const [xDomain, setXDomain] = useControllableState<readonly [number, number] | null>(
    props.xDomain,
    null,
    props.onXDomainChange,
  );
  const toggleSeries = useCallback(
    (id: string) =>
      setHidden(hidden.has(id) ? hiddenList.filter((h) => h !== id) : [...hiddenList, id]),
    [hidden, hiddenList, setHidden],
  );

  const xHidden = !xOpts || xOpts.hidden === true;
  const yHidden = !yOpts || yOpts.hidden === true;
  const colorsSig = (props.colors ?? []).join('|');
  const tickCount = xOpts?.tickCount;
  const maxLabelWidth = yOpts?.maxLabelWidth;
  const labels =
    props.labels === undefined ? preset.labels : props.labels === true ? 'inside' : props.labels;
  const utc = xOpts?.utc ?? false;
  const xFormat = xOpts?.format;
  const [d0, d1] = xDomain ?? [];
  const model = useMemo<TimelineModel>(
    () =>
      buildTimelineModel({
        width: root.width,
        height: root.height,
        tasks: prepared.tasks,
        lanes: prepared.lanes,
        rows: prepared.rows,
        dependencies: prepared.dependencies,
        x: {
          utc,
          ...(d0 !== undefined && d1 !== undefined ? { domain: [d0, d1] } : {}),
          ...(xFormat ? { format: xFormat } : {}),
          ...(tickCount !== undefined ? { tickCount } : {}),
          ...(xHidden ? { hidden: true } : {}),
        },
        y: {
          ...(yHidden ? { hidden: true } : {}),
          ...(maxLabelWidth !== undefined ? { maxLabelWidth } : {}),
        },
        ...(props.barSize !== undefined ? { barSize: props.barSize } : {}),
        ...(props.barRadius !== undefined ? { radius: props.barRadius } : {}),
        ...(props.laneGap !== undefined ? { laneGap: props.laneGap } : {}),
        labels,
        locale: root.locale,
      }),
    [
      root.width,
      root.height,
      root.locale,
      prepared,
      utc,
      d0,
      d1,
      xFormat,
      tickCount,
      xHidden,
      yHidden,
      maxLabelWidth,
      props.barSize,
      props.barRadius,
      props.laneGap,
      labels,
    ],
  );

  const { data, dateFormatter, durationFormatter } = props;
  const named = prepared.groupIds.length > 0;
  const texts = useMemo(() => {
    const { start, end, progress } = prepared.tasks;
    const fmt = inferDateFormat(start, utc);
    const date = (t: number) =>
      dateFormatter ? dateFormatter(t) : formatDate(t, { locale: root.locale, ...fmt });
    const duration = (ms: number) =>
      durationFormatter ? durationFormatter(ms) : formatTimelineDuration(ms, root.locale);
    const ends = (i: number) => {
      const s = start[i] as number;
      const e = end[i] as number;
      return Number.isFinite(e) && e > s ? e : s;
    };
    const rows = (i: number): TooltipRow[] => {
      const color = prepared.tasks.color[i] ?? 'var(--jc-series-1)';
      const row = (key: string, label: string, value: string, swatch = false): TooltipRow => ({
        key,
        label,
        value,
        color: swatch ? color : 'transparent',
        kind: 'bar',
      });
      const s = start[i] as number;
      const e = ends(i);
      const out: TooltipRow[] = [];
      if (named)
        out.push(
          row(
            'group',
            root.messages.series,
            prepared.groupIds[prepared.groupOf[i] as number] ?? '',
            true,
          ),
        );
      if (e > s) {
        out.push(row('start', root.messages.start, date(s), !named));
        out.push(row('end', root.messages.end, date(e)));
        out.push(row('duration', root.messages.duration, duration(e - s)));
      } else out.push(row('start', root.messages.start, date(s), !named));
      const p = progress?.[i];
      if (p !== undefined && Number.isFinite(p))
        out.push(row('progress', root.messages.progress, formatPercent(p, root.locale, 0)));
      const deps = prepared.waitsFor[i];
      if (deps?.length) out.push(row('deps', root.messages.dependsOn, deps.join(', ')));
      return out;
    };
    const title = (i: number) => {
      const name = prepared.names[i] ?? '';
      const lane = prepared.lanes[prepared.tasks.lane[i] as number] ?? '';
      return preset.lanePerTask || lane === name || !props.laneKey ? name : `${name} · ${lane}`;
    };
    return { rows, title, date, duration, ends };
  }, [
    prepared,
    utc,
    dateFormatter,
    durationFormatter,
    root.locale,
    root.messages,
    named,
    preset,
    props.laneKey,
  ]);

  const adapter = useMemo<ChartAdapter>(() => {
    const item = (task: number): ActiveItem | null => {
      const p = model.point(task);
      return p
        ? { position: task, series: prepared.tasks.group?.[task] ?? 0, x: p.x, y: p.y }
        : null;
    };
    const tooltip = (a: ActiveItem): TooltipData | null =>
      model.box(a.position)
        ? { title: texts.title(a.position), rows: texts.rows(a.position) }
        : null;
    return {
      marks: model.marks,
      hitTest: (x, y) => item(model.hitTest(x, y)),
      tooltip,
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => item(model.step(a?.position ?? -1, key)),
      itemAt: (position) => item(position),
      pointCount: model.count,
    };
  }, [model, prepared, texts]);

  const info = useMemo<SeriesInfo[]>(
    () =>
      prepared.groupIds.length
        ? prepared.groupIds.map((id, k) => ({
            id,
            label: id === '' ? '—' : id,
            color: props.colors?.[k] ?? seriesColor(k),
            kind: 'bar',
            symbol: 'square',
            visible: !hidden.has(id),
          }))
        : [
            {
              id: 'tasks',
              label: root.messages.task,
              color: props.color ?? props.colors?.[0] ?? seriesColor(0),
              kind: 'bar',
              symbol: 'square',
              visible: true,
            },
          ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prepared.groupIds, hidden, colorsSig, props.color, root.messages.task],
  );

  const tableLimit = typeof props.accessibilityTable === 'number' ? props.accessibilityTable : 60;
  const table = useMemo<DataTable | undefined>(() => {
    const n = prepared.tasks.start.length;
    if (props.accessibilityTable === false || (n > tableLimit && props.accessibilityTable !== true))
      return undefined;
    const { start, progress } = prepared.tasks;
    const m = root.messages;
    const lanes = !preset.lanePerTask && Boolean(props.laneKey);
    const columns = [
      m.task,
      ...(lanes ? [m.category] : []),
      ...(named ? [m.series] : []),
      m.start,
      m.end,
      m.duration,
      ...(progress ? [m.progress] : []),
      ...(prepared.dependencies.length ? [m.dependsOn] : []),
    ];
    const rows: string[][] = [];
    for (let i = 0; i < Math.min(n, tableLimit); i++) {
      const s = start[i] as number;
      if (!Number.isFinite(s)) continue;
      const e = texts.ends(i);
      const p = progress?.[i];
      rows.push([
        prepared.names[i] ?? '',
        ...(lanes ? [prepared.lanes[prepared.tasks.lane[i] as number] ?? ''] : []),
        ...(named ? [prepared.groupIds[prepared.groupOf[i] as number] ?? ''] : []),
        texts.date(s),
        texts.date(e),
        e > s ? texts.duration(e - s) : '—',
        ...(progress
          ? [p !== undefined && Number.isFinite(p) ? formatPercent(p, root.locale, 0) : '—']
          : []),
        ...(prepared.dependencies.length ? [prepared.waitsFor[i]?.join(', ') || '—'] : []),
      ]);
    }
    return { columns, rows };
  }, [prepared, texts, named, preset, props.laneKey, props.accessibilityTable, tableLimit, root]);

  const event = (a: ActiveItem | null): TimelineTaskEvent<T> | null => {
    if (!a || !model.box(a.position)) return null;
    const i = a.position;
    return {
      datum: data[i] as T,
      index: i,
      start: prepared.tasks.start[i] as number,
      end: texts.ends(i),
      lane: prepared.lanes[prepared.tasks.lane[i] as number] ?? '',
      group: named ? (prepared.groupIds[prepared.groupOf[i] as number] ?? null) : null,
    };
  };

  const empty = !prepared.tasks.start.some((t) => Number.isFinite(t));
  const frame = model.frame;
  const plot = frame.plot;
  const bounds = model.bounds;
  const axes: ZoomAxis[] = empty
    ? []
    : [
        {
          dim: 'x',
          bounds,
          minSpan: Math.max(60_000, (bounds[1] - bounds[0]) * (zoomOpts?.minSpan ?? 0.01)),
          domain: xDomain ? ((frame.x as TimeScale).domain as [number, number]) : null,
          pixels: [plot.x, plot.x + plot.width],
          set: setXDomain,
        },
      ];
  const range = (message: (from: string, to: string) => string, from: number, to: number) =>
    message(texts.date(from), texts.date(to));
  const onBrushRect = (rect: BrushRect) => {
    const from = (frame.x as TimeScale).invert(rect.x0);
    const to = (frame.x as TimeScale).invert(rect.x1);
    props.onBrush?.({ from, to });
    root.store.setState({ announcement: range(root.messages.selectedRange, from, to) });
  };
  const gestures = useZoomGestures({
    root,
    plot,
    axes,
    zoom: zoomOpts,
    brush: props.brush && axes.length ? 'x' : null,
    onBrush: onBrushRect,
    describe: ([x]) => (x ? range(root.messages.visibleRange, x[0], x[1]) : ''),
  });

  return (
    <ChartView
      root={root}
      base={props}
      kind={preset.kind}
      adapter={adapter}
      frame={frame}
      plot={plot}
      series={info}
      toggleSeries={toggleSeries}
      labels={model.labels}
      empty={empty}
      tooltip={tooltipOpts ?? false}
      legend={legendOpts && (prepared.groupIds.length > 1 || props.legend) ? legendOpts : false}
      legendForSingle={Boolean(props.legend)}
      {...(table ? { table } : {})}
      dimOnActive
      clip
      {...(props.activeIndex !== undefined ? { activePosition: props.activeIndex } : {})}
      onActiveChange={(a) => {
        const e = event(a);
        props.onHover?.(e);
        props.onActiveIndexChange?.(e ? e.index : null);
      }}
      onItemClick={(a) => {
        const e = event(a);
        if (e) props.onClick?.(e);
      }}
      {...(props.highlightedSeries !== undefined
        ? { highlightedSeries: props.highlightedSeries }
        : {})}
      {...(gestures.handlers ? { surfaceHandlers: gestures.handlers } : {})}
      controls={gestures.controls}
      // Tasks morph when the data or the shown groups change; zoom and pan draw at once.
      morphKey={prepared}
      overlay={<BrushOverlay plot={plot} />}
      background={
        gridOpts ? (
          <ChartGrid
            horizontal={gridOpts.horizontal ?? false}
            vertical={gridOpts.vertical ?? true}
          />
        ) : null
      }
      foreground={
        <>
          {xOpts && !xOpts.hidden ? (
            <ChartAxis
              position="bottom"
              line={xOpts.line ?? true}
              {...(xOpts.title ? { title: xOpts.title } : {})}
            />
          ) : null}
          {yOpts && !yOpts.hidden ? (
            <ChartAxis position="left" {...(yOpts.title ? { title: yOpts.title } : {})} />
          ) : null}
        </>
      }
    >
      {props.children}
    </ChartView>
  );
}

/**
 * Timeline chart: tasks or events from a start to an end on a time axis, in lanes (`laneKey`,
 * overlapping items stack inside their lane), with milestones, optional progress, dependency
 * arrows and groups. Zoom and pan the time axis with `zoom`.
 *
 * ```tsx
 * <TimelineChart data={bookings} startKey="from" endKey="to" laneKey="room" labelKey="guest" />
 * ```
 */
export function TimelineChart<T extends object>(props: TimelineChartProps<T>): ReactElement {
  return <TimelineEngine {...props} preset={TIMELINE} />;
}

/** Props of `GanttChart`: `TimelineChartProps` without `laneKey` (one row per task). */
export type GanttChartProps<T extends object> = Omit<TimelineChartProps<T>, 'laneKey'>;

/**
 * Gantt chart: a `TimelineChart` with one row per task, named on the left, in data order.
 * Progress (`progressKey`), dependencies (`idKey` + `dependenciesKey`), milestones (no end) and
 * groups (`groupKey`) work as in the timeline.
 *
 * ```tsx
 * <GanttChart data={plan} labelKey="task" startKey="start" endKey="end"
 *   progressKey="done" dependenciesKey="after" groupKey="team" />
 * ```
 */
export function GanttChart<T extends object>(props: GanttChartProps<T>): ReactElement {
  return <TimelineEngine {...props} preset={GANTT} />;
}
