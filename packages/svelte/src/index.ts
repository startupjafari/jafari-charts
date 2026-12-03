/**
 * @startupjafari/charts-svelte — a Svelte action for Jafari Charts.
 *
 * ```svelte
 * <script>
 *   import { chart } from '@startupjafari/charts-svelte';
 *   let rows = [...];
 * </script>
 * <div use:chart={{ type: 'line', data: rows, xKey: 'month', yKey: 'revenue' }} />
 * ```
 *
 * An action is a plain function, so the package needs no Svelte compiler integration and
 * works with Svelte 3, 4 and 5. It mounts the React implementation of the charts through
 * `createChart` from `@startupjafari/charts/vanilla`: there is no second renderer, and React
 * and React DOM must be installed next to Svelte.
 */
import {
  createChart,
  isChartType,
  type ChartHandle,
  type ChartType,
  type ChartTypeProps,
} from '@startupjafari/charts/vanilla';
import type { ComponentType } from 'react';

export type { ChartHandle, ChartType, ChartTypeProps } from '@startupjafari/charts/vanilla';

/** Extra options of the action (not passed to the chart). */
export interface ChartActionOptions {
  /** Called with the chart handle once it has rendered. */
  onReady?: (handle: ChartHandle) => void;
  /** Called when a chart type cannot be loaded. */
  onError?: (error: unknown) => void;
}

/**
 * Parameters of the `chart` action: the chart type (a name or a React chart component) and
 * the chart's props, side by side.
 */
export type ChartActionParameters<T extends object = Record<string, never>> =
  | {
      [K in ChartType]: { type: K } & ChartTypeProps<T>[K] & ChartActionOptions;
    }[ChartType]
  | ({ type: ComponentType<never> } & Record<string, unknown> & ChartActionOptions);

/** What the action returns to Svelte. */
export interface ChartActionReturn<T extends object = Record<string, never>> {
  update(parameters: ChartActionParameters<T>): void;
  destroy(): void;
}

function split<T extends object>(parameters: ChartActionParameters<T>) {
  const { type, onReady, onError, ...props } = parameters as {
    type: ChartType | ComponentType<object>;
  } & ChartActionOptions &
    Record<string, unknown>;
  return { type, onReady, onError, props };
}

/**
 * Svelte action: `<div use:chart={{ type: 'bar', data, xKey: 'month', yKey: 'v' }} />`.
 * New parameters update the chart (removed props go back to the defaults); a new `type`
 * mounts a new chart. The element should be empty: the chart renders into it.
 */
export function chart<T extends object = Record<string, never>>(
  node: HTMLElement,
  parameters: ChartActionParameters<T>,
): ChartActionReturn<T> {
  let handle: ChartHandle | null = null;
  let type: ChartType | ComponentType<object> | null = null;
  let keys = new Set<string>();

  const mount = (p: ReturnType<typeof split<T>>) => {
    type = p.type;
    keys = new Set(Object.keys(p.props));
    const mounted = (
      isChartType(p.type)
        ? createChart(node, p.type, p.props as never)
        : createChart(node, p.type, p.props)
    ) as ChartHandle;
    handle = mounted;
    mounted.ready.then(
      () => {
        if (handle === mounted) p.onReady?.(mounted);
      },
      (error: unknown) => p.onError?.(error),
    );
  };

  mount(split(parameters));

  return {
    update(next) {
      const p = split(next);
      if (p.type !== type || !handle) {
        handle?.destroy();
        mount(p);
        return;
      }
      const props: Record<string, unknown> = { ...p.props };
      for (const key of keys) if (!(key in props)) props[key] = undefined;
      keys = new Set(Object.keys(p.props));
      handle.update(props);
    },
    destroy() {
      handle?.destroy();
      handle = null;
    },
  };
}

export default chart;
