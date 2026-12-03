import type {
  AxisValue,
  CurveType,
  DimensionKey,
  DownsampleMethod,
  NumericKey,
  SymbolShape,
} from '@startupjafari/charts-core';
import type { ReactNode } from 'react';
import type { LegendOptions } from '../../components/ChartLegend';
import type { TooltipOptions } from '../../components/ChartTooltip';
import type { BaseChartProps } from '../../internal/useChartRoot';

/** One series of a cartesian chart (an entry of `series`). */
export interface SeriesConfig<T> {
  /** Field holding this series' values. Type-checked against the datum type. */
  key: NumericKey<T>;
  /** Name in the legend, tooltip and data table (default: `key`). */
  label?: string;
  /** Any CSS colour. Defaults to the theme's series colour for this slot. */
  color?: string;
  /** Mark type (Combo Chart). */
  type?: 'line' | 'area' | 'bar';
  /** Line/area interpolation of this series (default: the chart's `curve`). */
  curve?: CurveType;
  /** Dashed line (line series). */
  dashed?: boolean;
  /** Value axis (Combo Chart): `right` adds a secondary axis. */
  axis?: 'left' | 'right';
  /** Series with the same id are stacked. */
  stackId?: string;
  /** Markers on every point of this series (default: the chart's `dots`). */
  dots?: boolean;
  /** Marker shape of this series (default circle; varied per series with `differentiate`). */
  symbol?: SymbolShape;
  /** Formats this series' values in tooltips and labels. */
  format?: (value: number) => string;
  /**
   * Bar series: colour of each bar from its datum (`index` = index in `data`); return
   * `undefined` to keep the series colour. Tooltips show the bar's colour. Ignored for
   * lines and areas and by the Waterfall Chart, which colours its own bars.
   */
  colorBy?: (datum: T, index: number) => string | undefined;
}

/**
 * Options of the category/x dimension. In horizontal bar charts this axis is drawn on the
 * left: `xAxis` always configures the categories and `yAxis` the values, whichever side
 * they are drawn on.
 */
export interface XAxisOptions {
  /** Hide the axis (same as `xAxis={false}`). */
  hidden?: boolean;
  /** Desired number of ticks on continuous axes (a hint: ticks stay at round values). */
  tickCount?: number;
  /** Formats tick labels (numbers, timestamps or category labels). */
  format?: (value: number | string) => string;
  /** Override the detected dimension type. */
  type?: 'number' | 'time' | 'category';
  /** Interpret and label times in UTC. */
  utc?: boolean;
  /** Draw the axis baseline. */
  line?: boolean;
  /** Axis title. */
  title?: string;
  /** Category axes: longest a label line may be before it wraps or is truncated, px. */
  maxLabelWidth?: number;
  /**
   * Category axes: long labels wrap at word boundaries onto up to this many lines (default
   * 2 for text categories, 1 for dates and numbers); the last line ends with an ellipsis if
   * the label still does not fit. Left (horizontal) axes wrap when a category is tall
   * enough for the lines; bottom axes wrap instead of skipping labels when the first word of
   * every label fits its category (otherwise labels are thinned). `1` truncates.
   */
  maxLines?: number;
}

/**
 * Options of the value dimension (bottom axis in horizontal bar charts, see `XAxisOptions`).
 */
export interface YAxisOptions {
  /** Hide the axis (same as `yAxis={false}`); the grid and the domain are kept. */
  hidden?: boolean;
  /** Desired number of ticks (a hint: ticks stay at round values). */
  tickCount?: number;
  /** Formats tick labels. */
  format?: (value: number) => string;
  /** Fixed lower bound of the domain (default: from the data). */
  min?: number;
  /** Fixed upper bound of the domain (default: from the data). */
  max?: number;
  /** `true`, `false` or `'auto'` (zero included when close to the data). */
  includeZero?: boolean | 'auto';
  /** `'linear'` (default) or `'log'` (positive values only). */
  scale?: 'linear' | 'log';
  /** Extend the domain to round tick values (default true; false for percent stacks). */
  nice?: boolean;
  /** Axis title. */
  title?: string;
  /** Draw the axis baseline. */
  line?: boolean;
  /**
   * Whole-number ticks only, for counts (users, complaints): a tiny domain such as 0–2
   * gets 0, 1, 2 instead of 0, 0.5, 1 …; the domain is rounded out to whole numbers.
   */
  integer?: boolean;
}

/** Which gridlines to draw. */
export interface GridOptions {
  /** Lines at the value ticks (default true). */
  horizontal?: boolean;
  /** Lines at the x ticks (default false; true in `ScatterChart`). */
  vertical?: boolean;
}

/** Crosshair options (line and area charts). */
export interface CrosshairOptions {
  /** Also draw a horizontal line at the pointer (default false). */
  horizontal?: boolean;
}

/**
 * Downsampling of line and area series. Above the threshold the drawn points are reduced;
 * tooltips, hit testing and the data table keep every point.
 */
export interface DownsampleOptions {
  /** `'lttb'` (default: keeps the visual shape) or `'minmax'` (keeps every extreme). */
  method?: DownsampleMethod;
  /** Target number of points (default: 2 × plot width). */
  threshold?: number;
}

/** Payload of hover and click callbacks. */
export interface ChartItemEvent<T> {
  /** The data row. */
  datum: T;
  /** Index into `data`. */
  index: number;
  /** Series key, or null when the whole category is active (shared tooltip). */
  series: string | null;
  /** Value of `series` (null for shared items or missing values). */
  value: number | null;
  /** Raw x value of the datum. */
  x: AxisValue | null;
}

/** Payload of `onBrush` of cartesian charts: the selected x range or categories. */
export interface CartesianBrushEvent {
  /** First selected x value (timestamp, number or category label). */
  from: AxisValue;
  /** Last selected x value. */
  to: AxisValue;
  /** Index into `data` of the first selected datum. */
  startIndex: number;
  /** Index into `data` of the last selected datum. */
  endIndex: number;
}

/** Zoom and pan options. */
export interface ZoomOptions {
  /** Wheel zoom: `'ctrl'` requires Ctrl/⌘ (or a trackpad pinch); `true` zooms on any wheel. */
  wheel?: boolean | 'ctrl';
  /**
   * Smallest visible span as a fraction of the full range (default 0.01). Category
   * axes always keep at least one whole category.
   */
  minSpan?: number;
}

/**
 * Props of `LineChart` and the base of every cartesian chart (area, bar, combo, waterfall,
 * sparkline).
 */
export interface CartesianChartProps<T extends object> extends BaseChartProps {
  /** Data rows (any order for time and number x: they are sorted by x). */
  data: readonly T[];
  /** Field for the x axis (dates, numbers or categories). */
  xKey: DimensionKey<T>;
  /** Single-series shortcut for `series={[{ key: yKey }]}`. */
  yKey?: NumericKey<T>;
  /** Series to draw, one numeric field each (takes precedence over `yKey`). */
  series?: readonly SeriesConfig<T>[];
  /** Colour for the single-series shortcut. */
  color?: string;
  /** Label for the single-series shortcut. */
  label?: string;
  /** Line/area interpolation (default `'monotone'`: smooth and never overshoots the data). */
  curve?: CurveType;
  /** Category/x dimension, whichever side it is drawn on (left in horizontal bar charts). */
  xAxis?: boolean | XAxisOptions;
  /** Value dimension, whichever side it is drawn on (bottom in horizontal bar charts). */
  yAxis?: boolean | YAxisOptions;
  /** Secondary value axis for series with `axis: 'right'`. */
  y2Axis?: boolean | YAxisOptions;
  /** Gridlines: `false` hides them (default: horizontal lines). */
  grid?: boolean | GridOptions;
  /** Tooltip: `false` hides it (default: a shared tooltip). */
  tooltip?: boolean | TooltipOptions;
  /** Legend: shown by default for two or more series; `true` shows it for one. */
  legend?: boolean | LegendOptions;
  /** Vertical hairline at the active x (default on, except for bar charts). */
  crosshair?: boolean | CrosshairOptions;
  /** Markers on every point. */
  dots?: boolean;
  /** Distinct marker shapes and dash patterns per series (identity without colour). */
  differentiate?: boolean;
  /**
   * Formats values in tooltips, labels and the data table (`series` is the series key).
   * A series' own `format` takes precedence.
   */
  valueFormatter?: (value: number, series: string) => string;
  /** Formats x values in tooltips and the data table. */
  xFormatter?: (value: AxisValue) => string;
  /** Controlled hidden series (keys); the legend toggles them. */
  hiddenSeries?: readonly string[];
  /** Initially hidden series when `hiddenSeries` is not controlled. */
  defaultHiddenSeries?: readonly string[];
  /** Called when the legend shows or hides a series. */
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** Controlled active data index (`null` = none). */
  activeIndex?: number | null;
  /** Called when the active data index changes (pointer, touch or keyboard). */
  onActiveIndexChange?: (index: number | null) => void;
  /** Called when the active item changes; `null` when the pointer leaves. */
  onHover?: (event: ChartItemEvent<T> | null) => void;
  /** Called on a click, tap or Enter on an item. */
  onClick?: (event: ChartItemEvent<T>) => void;
  /**
   * Downsampling of long line and area series (default: LTTB to about two points per
   * pixel); `false` draws every point.
   */
  downsample?: false | DownsampleOptions;
  /**
   * Live data: `data` only grows at the end (and may drop rows from its start, a sliding
   * window), and rows already passed are never changed. The chart then reads only the new
   * rows of each update, so appending N rows to M costs O(N) instead of O(M) — for streams
   * into large series. Pass a new array each time (`[...rows, ...more]`) and keep the row
   * objects you already passed. Anything else (a different array, unsorted or invalid x,
   * category x) is read in full as usual. Default `false`.
   */
  incremental?: boolean;
  /**
   * Zoom & pan: Ctrl/⌘ + wheel or pinch, drag to pan, `+` / `-` / `0` and Shift + arrows
   * on the focused chart. Continuous x axes zoom their domain (`xDomain`); category axes
   * (bars, category x) show a window of whole categories (`categoryRange`).
   */
  zoom?: boolean | ZoomOptions;
  /** Controlled visible x domain (timestamps or numbers) of a continuous x axis. */
  xDomain?: readonly [number, number] | null;
  /** Called when zooming or panning changes the x domain (`null` = the full range). */
  onXDomainChange?: (domain: readonly [number, number] | null) => void;
  /**
   * Controlled category window of a band axis as inclusive positions `[start, end]`
   * (data order; time data in time order); `null` shows every category.
   */
  categoryRange?: readonly [number, number] | null;
  /** Called when zooming or panning changes the category window (`null` = all). */
  onCategoryRangeChange?: (range: readonly [number, number] | null) => void;
  /**
   * Drag to select an x range or a range of categories. With `zoom`, the selection zooms in
   * (Shift + drag pans a zoomed view).
   */
  brush?: boolean;
  /** Called with the selected range when a brush selection ends. */
  onBrush?: (range: CartesianBrushEvent) => void;
  /** Charts with the same `syncId` show the crosshair and tooltip together. */
  syncId?: string;
  /** Controlled emphasis of one series (others fade); `null` clears it. */
  highlightedSeries?: string | null;
  /** Primitives drawn above the data (`<ChartReferenceLine>`, `<ChartAnnotation>` …). */
  children?: ReactNode;
}

/** Options that only bar-based charts expose. */
export interface BarOptions {
  /** Corner radius of the bar's data end, px. */
  barRadius?: number;
  /** Maximum bar thickness, px. */
  maxBarSize?: number;
  /** Gap between touching bars, px. */
  barGap?: number;
  /** Space between categories as a fraction of the category width (0–1). */
  categoryGap?: number;
  /** Value labels at bar ends. */
  labels?: boolean;
}
