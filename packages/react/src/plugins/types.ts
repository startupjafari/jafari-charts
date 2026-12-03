import type { ComponentType } from 'react';
import type { ActiveItem, ChartInstance, InteractionState } from '../providers/ChartContext';

/**
 * Props of a plugin layer component. The component renders inside the chart, so it may
 * also call `useChart()`, `useChartCoordinates()` (cartesian charts) or `useStoreSelector`.
 *
 * @experimental The plugin API is outside semver until a 1.x release declares it stable.
 */
export interface ChartPluginLayerProps {
  /** The chart the layer is drawn in (same object as `useChart()`). */
  chart: ChartInstance;
}

/**
 * The active item changed (pointer, touch, keyboard, a synchronised chart or the
 * controlled `activeIndex`); `item` is null when nothing is active.
 *
 * @experimental
 */
export interface ChartHoverEvent {
  item: ActiveItem | null;
  source: InteractionState['source'];
}

/**
 * An item was clicked, tapped or chosen with Enter/Space.
 *
 * @experimental
 */
export interface ChartClickEvent {
  item: ActiveItem;
  source: 'pointer' | 'keyboard';
}

/**
 * The user zoomed or panned an axis (wheel, pinch, drag, brush, keys, reset). `domain` is
 * in data units (timestamps, numbers or category positions); `null` is the full extent.
 * `instant` is true while the view follows the pointer.
 *
 * @experimental
 */
export interface ChartZoomEvent {
  axis: 'x' | 'y';
  domain: readonly [number, number] | null;
  instant: boolean;
}

/**
 * A chart plugin: layers drawn in the chart and observers of its interaction events. Pass
 * plugins to a chart (`plugins={[…]}`) or to `ChartProvider` (every chart below). A chart's
 * plugin replaces a provider plugin with the same `name`.
 *
 * Layers are React components rendered inside the chart in chart pixels:
 * `background` (SVG under the data marks), `foreground` (SVG over everything, including the
 * crosshair) and `html` (absolutely positioned HTML over the surface). The SVG layers are
 * part of SVG/PNG/PDF exports; layers never receive pointer events unless they opt in
 * (`pointer-events: auto`).
 *
 * @experimental The plugin API is outside semver until a 1.x release declares it stable: a
 * minor version may change its shape.
 */
export interface ChartPlugin {
  /** Unique name (deduplication between provider and chart, React keys). */
  name: string;
  /** SVG content drawn under the data marks. */
  background?: ComponentType<ChartPluginLayerProps>;
  /** SVG content drawn over the data marks, labels and crosshair. */
  foreground?: ComponentType<ChartPluginLayerProps>;
  /** HTML content over the chart surface. */
  html?: ComponentType<ChartPluginLayerProps>;
  /** Called when the active item changes. */
  onHover?: (event: ChartHoverEvent, chart: ChartInstance) => void;
  /** Called when an item is clicked or chosen with the keyboard. */
  onClick?: (event: ChartClickEvent, chart: ChartInstance) => void;
  /** Called when the user zooms or pans (charts with `zoom`). */
  onZoom?: (event: ChartZoomEvent, chart: ChartInstance) => void;
}

/**
 * Identity helper that types a plugin object (`definePlugin({ name: 'x', … })`).
 *
 * @experimental
 */
export function definePlugin(plugin: ChartPlugin): ChartPlugin {
  return plugin;
}
