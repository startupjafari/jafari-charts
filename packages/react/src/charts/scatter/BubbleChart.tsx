import type { NumericKey } from '@startupjafari/charts-core';
import type { ReactElement } from 'react';
import { ScatterChart, type ScatterChartProps } from './ScatterChart';

/** Props of `BubbleChart`: `ScatterChartProps` with a required `sizeKey`. */
export interface BubbleChartProps<T extends object> extends ScatterChartProps<T> {
  /** Numeric field encoded as bubble size; bubble *area* is proportional to the value. */
  sizeKey: NumericKey<T>;
}

/**
 * Bubble chart: a `ScatterChart` whose points are sized by a third value (`sizeKey`). A thin
 * alias with the same props and engine; it only makes `sizeKey` required.
 *
 * ```tsx
 * <BubbleChart data={countries} xKey="gdp" yKey="lifeExpectancy" sizeKey="population" />
 * ```
 */
export function BubbleChart<T extends object>(props: BubbleChartProps<T>): ReactElement {
  return <ScatterChart {...props} />;
}
