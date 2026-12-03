import type {
  CartesianFrame,
  ChartMessages,
  Mark,
  Rect,
  Store,
  SymbolShape,
} from '@startupjafari/charts-core';
import { createContext, useContext, type ReactNode } from 'react';

/**
 * The item under the pointer or keyboard focus.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export interface ActiveItem {
  /** Position along the primary dimension (sorted x, slice index, cell index…). */
  position: number;
  /** Series index, or -1 when the whole position is active (shared tooltips). */
  series: number;
  /** Pixel anchor for tooltips (x). */
  x: number;
  /** Pixel anchor for tooltips (y). */
  y: number;
}

/**
 * Fast-changing state of a chart, kept in its store (`useChart().store`).
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export interface InteractionState {
  /** The active item (pointer, touch, keyboard, controlled or synchronised), or null. */
  active: ActiveItem | null;
  /** How `active` was set: keyboard focus announces values to screen readers. */
  source: 'pointer' | 'keyboard' | 'touch' | 'controlled' | 'sync' | null;
  /** Pointer position in chart pixels (for crosshair labels). */
  pointer: { x: number; y: number } | null;
  /** Series emphasised from the legend. */
  highlight: number | null;
  /**
   * In-progress brush selection in pixels: `from`/`to` along x; `y0`/`y1` along y for
   * rectangular or vertical selections (the full plot height when absent).
   */
  brush: { from: number; to: number; y0?: number; y1?: number } | null;
  /** Text for the live region (zoom range, selection); replaces the keyboard readout. */
  announcement: string | null;
}

/** Shape of a series swatch in legends and tooltips. */
export type SwatchKind = 'line' | 'area' | 'bar' | 'point' | 'slice';

/** A series (or slice, group, category) as the legend and tooltip show it. */
export interface SeriesInfo {
  /** Id used by `hiddenSeries` and `toggleSeries`. */
  id: string;
  /** Display name. */
  label: string;
  /** CSS colour of the swatch. */
  color: string;
  /** Swatch shape. */
  kind: SwatchKind;
  /** Marker shape (point swatches and `differentiate`). */
  symbol: SymbolShape;
  /** SVG dash array of the line swatch. */
  dash?: string;
  /** False when hidden from the legend. */
  visible: boolean;
  /** Optional value shown next to the legend label (pie/donut). */
  value?: string;
}

/** One row of a tooltip. */
export interface TooltipRow {
  /** Stable React key of the row. */
  key: string;
  /** Series or item name. */
  label: string;
  /** Formatted value. */
  value: string;
  /** CSS colour of the swatch. */
  color: string;
  /** Swatch shape. */
  kind: SwatchKind;
  /** Marker shape of a point swatch. */
  symbol?: SymbolShape;
  /** SVG dash array of a line swatch. */
  dash?: string;
  /** Emphasised row (the series under the pointer in a shared tooltip). */
  active?: boolean;
}

/** Content of a tooltip (also passed to `TooltipOptions.render`). */
export interface TooltipData {
  /** Heading (the x value or category); empty for none. */
  title: string;
  /** Rows, one per series or item. */
  rows: TooltipRow[];
  /** Optional last line (e.g. a total). */
  footer?: string;
}

/**
 * Everything a chart type contributes to the shared interaction layer.
 *
 * @experimental Building block for new chart types: outside semver until a 1.x release
 * declares it stable, so a minor version may change it.
 */
export interface ChartAdapter {
  /** Static data marks. */
  marks: Mark[];
  /** Item at a pixel position of the surface, or null. */
  hitTest(x: number, y: number): ActiveItem | null;
  /** Tooltip content for an item (null: no tooltip). */
  tooltip(active: ActiveItem): TooltipData | null;
  /** Marks redrawn on top to emphasise the active item (dims the rest when non-empty). */
  activeMarks(active: ActiveItem): Mark[];
  /** Keyboard navigation. */
  move(
    active: ActiveItem | null,
    key: 'next' | 'prev' | 'first' | 'last' | 'up' | 'down',
  ): ActiveItem | null;
  /** Item for a controlled position (`activeIndex` prop). */
  itemAt(position: number, series?: number): ActiveItem | null;
  /** Total number of data points (for the accessible description). */
  pointCount: number;
  /** Value shared with synchronised charts (`syncId`), e.g. the x value. */
  syncKey?(active: ActiveItem): string | number | null;
  /** Item matching a value published by a synchronised chart. */
  fromSyncKey?(key: string | number): ActiveItem | null;
}

/** The surrounding chart, as `useChart()` returns it. */
export interface ChartInstance {
  /** Chart id (prefix of generated element ids). */
  id: string;
  /** Surface width, px. */
  width: number;
  /** Surface height, px. */
  height: number;
  /** Plot rectangle inside the axes, px. */
  plot: Rect;
  /**
   * Present for cartesian charts.
   *
   * @experimental Outside semver until a 1.x release declares it stable (building block for
   * new chart types).
   */
  frame: CartesianFrame | null;
  /**
   * Interaction store (read with `useStoreSelector`).
   *
   * @experimental Outside semver until a 1.x release declares it stable (building block for
   * new chart types).
   */
  store: Store<InteractionState>;
  /** Resolved locale. */
  locale: string;
  /** Resolved built-in strings. */
  messages: ChartMessages;
  /** Series as the legend shows them. */
  series: SeriesInfo[];
  /** Shows or hides a series (as a legend click does). */
  toggleSeries(id: string): void;
  /**
   * The chart type's adapter.
   *
   * @experimental Outside semver until a 1.x release declares it stable (building block for
   * new chart types).
   */
  adapter: ChartAdapter;
  /**
   * Renderer in use for the data marks: `'svg'`, `'canvas'`, `'webgl'` or the `name` of a
   * custom renderer module (after `'auto'` and any fallback were resolved).
   */
  renderer: 'svg' | 'canvas' | 'webgl' | (string & {});
  /** True when the user prefers reduced motion or animation is disabled. */
  reducedMotion: boolean;
}

const ChartInstanceContext = createContext<ChartInstance | null>(null);

export function ChartInstanceProvider({
  value,
  children,
}: {
  value: ChartInstance;
  children?: ReactNode;
}) {
  return <ChartInstanceContext.Provider value={value}>{children}</ChartInstanceContext.Provider>;
}

/** Access the surrounding chart (scales, plot area, interaction store, series). */
export function useChart(): ChartInstance {
  const ctx = useContext(ChartInstanceContext);
  if (!ctx) throw new Error('Jafari Charts primitives must be rendered inside a chart component.');
  return ctx;
}

/** Like `useChart` but returns null outside a chart (for primitives with explicit props). */
export function useOptionalChart(): ChartInstance | null {
  return useContext(ChartInstanceContext);
}
