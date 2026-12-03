import { createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type {
  AreaChartProps,
  BarChartProps,
  ColumnChartProps,
  ComboChartProps,
  GroupedBarChartProps,
  HorizontalBarChartProps,
  LineChartProps,
  SparklineProps,
  StackedAreaChartProps,
  StackedBarChartProps,
  WaterfallChartProps,
} from '../charts/cartesian/charts';
import type { CandlestickChartProps } from '../charts/cartesian/CandlestickChart';
import type { HistogramChartProps } from '../charts/cartesian/HistogramChart';
import type { FunnelChartProps } from '../charts/funnel/FunnelChart';
import type { GeoChartProps } from '../charts/geo/GeoChart';
import type { CalendarHeatmapProps } from '../charts/heatmap/CalendarHeatmap';
import type { HeatmapChartProps } from '../charts/heatmap/HeatmapChart';
import type { DonutChartProps, PieChartProps } from '../charts/polar/PieChart';
import type { GaugeChartProps, RadialProgressChartProps } from '../charts/polar/RadialCharts';
import type { NetworkChartProps } from '../charts/network/NetworkChart';
import type { RadarChartProps } from '../charts/radar/RadarChart';
import type { SankeyChartProps } from '../charts/sankey/SankeyChart';
import type { BubbleChartProps } from '../charts/scatter/BubbleChart';
import type { ScatterChartProps } from '../charts/scatter/ScatterChart';
import type { SunburstChartProps } from '../charts/sunburst/SunburstChart';
import type { GanttChartProps, TimelineChartProps } from '../charts/timeline/TimelineChart';
import type { TreeChartProps } from '../charts/tree/TreeChart';
import type { TreemapChartProps } from '../charts/treemap/TreemapChart';

/** A data row when no row type is given. */
export type ChartRow = Record<string, unknown>;

/**
 * Props of each chart type, by the name `createChart` accepts (`'line'` → `LineChartProps`).
 * `T` is the type of the data rows.
 */
export interface ChartTypeProps<T extends object = ChartRow> {
  line: LineChartProps<T>;
  area: AreaChartProps<T>;
  'stacked-area': StackedAreaChartProps<T>;
  bar: BarChartProps<T>;
  'horizontal-bar': HorizontalBarChartProps<T>;
  'grouped-bar': GroupedBarChartProps<T>;
  'stacked-bar': StackedBarChartProps<T>;
  combo: ComboChartProps<T>;
  sparkline: SparklineProps<T>;
  waterfall: WaterfallChartProps<T>;
  pie: PieChartProps<T>;
  donut: DonutChartProps<T>;
  'radial-progress': RadialProgressChartProps;
  gauge: GaugeChartProps;
  scatter: ScatterChartProps<T>;
  radar: RadarChartProps<T>;
  heatmap: HeatmapChartProps<T>;
  'calendar-heatmap': CalendarHeatmapProps<T>;
  funnel: FunnelChartProps<T>;
  treemap: TreemapChartProps<T>;
  column: ColumnChartProps<T>;
  bubble: BubbleChartProps<T>;
  histogram: HistogramChartProps<T>;
  candlestick: CandlestickChartProps<T>;
  timeline: TimelineChartProps<T>;
  gantt: GanttChartProps<T>;
  sunburst: SunburstChartProps<T>;
  sankey: SankeyChartProps<T>;
  tree: TreeChartProps;
  network: NetworkChartProps;
  geo: GeoChartProps<T>;
}

/** Name of a chart type for `createChart` (`'line'`, `'donut'`, `'calendar-heatmap'`…). */
export type ChartType = keyof ChartTypeProps;

type AnyComponent = ComponentType<object>;
type Loader = () => Promise<AnyComponent>;

const pick =
  <M>(load: () => Promise<M>, name: keyof M): Loader =>
  () =>
    load().then((m) => m[name] as unknown as AnyComponent);

// Each family is loaded on demand: naming a type never bundles every chart.
const cartesian = () => import('../entries/cartesian');
const LOADERS: Record<ChartType, Loader> = {
  line: pick(cartesian, 'LineChart'),
  area: pick(cartesian, 'AreaChart'),
  'stacked-area': pick(cartesian, 'StackedAreaChart'),
  bar: pick(cartesian, 'BarChart'),
  'horizontal-bar': pick(cartesian, 'HorizontalBarChart'),
  'grouped-bar': pick(cartesian, 'GroupedBarChart'),
  'stacked-bar': pick(cartesian, 'StackedBarChart'),
  combo: pick(cartesian, 'ComboChart'),
  sparkline: pick(cartesian, 'Sparkline'),
  waterfall: pick(cartesian, 'WaterfallChart'),
  pie: pick(() => import('../entries/pie'), 'PieChart'),
  donut: pick(() => import('../entries/pie'), 'DonutChart'),
  'radial-progress': pick(() => import('../entries/radial'), 'RadialProgressChart'),
  gauge: pick(() => import('../entries/radial'), 'GaugeChart'),
  scatter: pick(() => import('../entries/scatter'), 'ScatterChart'),
  radar: pick(() => import('../entries/radar'), 'RadarChart'),
  heatmap: pick(() => import('../entries/heatmap'), 'HeatmapChart'),
  'calendar-heatmap': pick(() => import('../entries/heatmap'), 'CalendarHeatmap'),
  funnel: pick(() => import('../entries/funnel'), 'FunnelChart'),
  treemap: pick(() => import('../entries/treemap'), 'TreemapChart'),
  column: pick(cartesian, 'ColumnChart'),
  bubble: pick(() => import('../entries/scatter'), 'BubbleChart'),
  histogram: pick(cartesian, 'HistogramChart'),
  candlestick: pick(cartesian, 'CandlestickChart'),
  timeline: pick(() => import('../entries/timeline'), 'TimelineChart'),
  gantt: pick(() => import('../entries/timeline'), 'GanttChart'),
  sunburst: pick(() => import('../entries/sunburst'), 'SunburstChart'),
  sankey: pick(() => import('../entries/sankey'), 'SankeyChart'),
  tree: pick(() => import('../entries/tree'), 'TreeChart'),
  network: pick(() => import('../entries/network'), 'NetworkChart'),
  geo: pick(() => import('../entries/geo'), 'GeoChart'),
};

/** The chart types `createChart` accepts by name. */
export const CHART_TYPES = Object.keys(LOADERS) as readonly ChartType[];

/** True when `value` names a chart type (`'line'`, `'donut'`…). */
export function isChartType(value: unknown): value is ChartType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOADERS, value);
}

/**
 * Loads the component of a chart type (its family is fetched on demand). Call it early to
 * preload a type, or to get the component itself.
 */
export function loadChart<K extends ChartType>(type: K): Promise<ComponentType<ChartTypeProps[K]>> {
  const load = LOADERS[type] as Loader | undefined;
  if (!load || !isChartType(type))
    return Promise.reject(
      new Error(
        `createChart: unknown chart type "${String(type)}" (expected ${CHART_TYPES.join(', ')}).`,
      ),
    );
  return load() as Promise<ComponentType<ChartTypeProps[K]>>;
}

/** A mounted chart: change its props or remove it. */
export interface ChartHandle<P extends object = ChartRow> {
  /** The element the chart is mounted in. */
  readonly element: Element;
  /** The current props. */
  readonly props: Readonly<P>;
  /**
   * Resolves once the chart has rendered: at once for a component, after its chart family has
   * loaded for a type name. Rejects when the type cannot be loaded.
   */
  readonly ready: Promise<void>;
  /**
   * Merges `props` into the current props and re-renders synchronously. A key set to
   * `undefined` falls back to the chart's default.
   */
  update(props: Partial<P>): void;
  /** Unmounts the chart and empties the element. Further calls do nothing. */
  destroy(): void;
}

/**
 * Mounts a chart into a DOM element without writing React code: for plain JavaScript and as
 * the base of the Vue and Svelte adapters. The chart is the React implementation (React and
 * React DOM must be installed); there is no second renderer.
 *
 * ```ts
 * import { createChart } from '@startupjafari/charts/vanilla';
 * import { LineChart } from '@startupjafari/charts';
 *
 * const chart = createChart(el, LineChart, { data, xKey: 'month', yKey: 'revenue' });
 * chart.update({ data: next });
 * chart.destroy();
 * ```
 *
 * Passing a component renders synchronously and bundles only that chart (give generic charts
 * their row type, `BarChart<Row>`, for exact prop types). Passing a type name (`'line'`) loads
 * the chart's family on demand (`ready` resolves after it rendered).
 */
export function createChart<P extends object>(
  element: Element,
  chart: ComponentType<P>,
  props: NoInfer<P>,
): ChartHandle<P>;
// A generic chart passed without its row type (`BarChart` rather than `BarChart<Row>`): the
// props are checked against the chart with the row type inferred from them.
export function createChart<const P extends object>(
  element: Element,
  chart: ComponentType<NoInfer<P>>,
  props: P,
): ChartHandle<ChartRow>;
export function createChart<K extends ChartType, T extends object = Record<string, never>>(
  element: Element,
  chart: K,
  props: ChartTypeProps<T>[K] & { data?: readonly T[] },
): ChartHandle<ChartTypeProps<T>[K]>;
export function createChart(
  element: Element,
  chart: ComponentType<object> | ChartType,
  initial: object,
): ChartHandle<object> {
  if (!element) throw new Error('createChart: an element is required.');
  let props: object = { ...initial };
  let component: AnyComponent | null = typeof chart === 'string' ? null : chart;
  let root: Root | null = createRoot(element);
  const render = () => {
    const r = root;
    const c = component;
    if (!r || !c) return;
    flushSync(() => r.render(createElement(c, props)));
  };
  let ready: Promise<void>;
  if (typeof chart === 'string') {
    ready = loadChart(chart).then((c) => {
      component = c as unknown as AnyComponent;
      render();
    });
    // Callers that never await `ready` must not see an unhandled rejection.
    ready.catch(() => {});
  } else {
    render();
    ready = Promise.resolve();
  }
  return {
    element,
    get props() {
      return props;
    },
    ready,
    update(next) {
      props = { ...props, ...next };
      render();
    },
    destroy() {
      const r = root;
      root = null;
      r?.unmount();
    },
  };
}
