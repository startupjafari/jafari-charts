import {
  createTickFormat,
  formatAuto,
  formatPercent,
  numericColumn,
  type NumericKey,
} from '@startupjafari/charts-core';
import {
  computeHistogram,
  type HistogramBinning,
  type HistogramNormalize,
} from '@startupjafari/charts-core/internal';
import { useMemo, type ReactElement } from 'react';
import { devWarn } from '../../internal/env';
import { useChartTexts } from '../../internal/useChartTexts';
import { CartesianChart, type CartesianPreset } from './CartesianChart';
import type { BarOptions, CartesianChartProps, SeriesConfig, YAxisOptions } from './types';

/** One bin of a histogram (event payloads). */
export interface HistogramBin {
  /** Index of the bin, left to right. */
  index: number;
  /** Lower edge (inclusive). */
  x0: number;
  /** Upper edge (exclusive; inclusive for the last bin). */
  x1: number;
  /** Axis label of the bin. */
  label: string;
  /** Number of values in the bin, per series key. */
  counts: Readonly<Record<string, number>>;
  /** Plotted value per series key (count, share or density, see `normalize`). */
  values: Readonly<Record<string, number>>;
}

/** Payload of `onClick` and `onHover` of `HistogramChart`. */
export interface HistogramBinEvent {
  bin: HistogramBin;
  /** Series key, or null when the whole bin is active (shared tooltip). */
  series: string | null;
  /** Plotted value of `series` (null for shared items). */
  value: number | null;
}

/** A field binned as its own series (several distributions on the same bins). */
export interface HistogramSeries<T> {
  /** Numeric field holding the raw values. */
  key: NumericKey<T>;
  /** Name in the legend, tooltip and data table (default: `key`). */
  label?: string;
  /** Any CSS colour (default: the theme's series colour for this slot). */
  color?: string;
}

/** Props of `HistogramChart`. */
export interface HistogramChartProps<T>
  extends
    Omit<
      CartesianChartProps<Record<string, number>>,
      | 'data'
      | 'xKey'
      | 'yKey'
      | 'series'
      | 'curve'
      | 'dots'
      | 'differentiate'
      | 'downsample'
      | 'xDomain'
      | 'onXDomainChange'
      | 'onHover'
      | 'onClick'
      | 'onBrush'
      | 'xFormatter'
      | 'syncId'
    >,
    BarOptions {
  /** Raw values: numbers, or rows with `valueKey` / `series` fields. */
  data: readonly T[];
  /** Field holding the values when `data` holds rows (one distribution). */
  valueKey?: T extends object ? NumericKey<T> : never;
  /** Several fields binned on the same bins (grouped, or stacked with `stacked`). */
  series?: T extends object ? readonly HistogramSeries<T>[] : never;
  /**
   * Bins: `'sturges'` (default), `'freedman-diaconis'` (robust to outliers), `'scott'`, a
   * desired number of bins (nice widths), or explicit ascending edges such as `[0, 50, 70, 90,
   * 100]` (bins of different widths: consider `normalize="density"`).
   */
  bins?: HistogramBinning;
  /** Range to bin (default: the data's extent); values outside are not counted. */
  domain?: readonly [number, number];
  /**
   * `count` (default), `percent` (share of each series' values) or `density` (share per unit
   * of x: fair for bins of different widths).
   */
  normalize?: HistogramNormalize;
  /** Stack several series in each bin instead of grouping them. */
  stacked?: boolean;
  /** Axis and tooltip label of a bin (default `"10–20"`). */
  binFormatter?: (x0: number, x1: number) => string;
  /** Called on a click, tap or Enter on a bin. */
  onClick?: (event: HistogramBinEvent) => void;
  /** Called when the active bin changes; `null` when the pointer leaves. */
  onHover?: (event: HistogramBinEvent | null) => void;
}

const BIN = '__bin';

/**
 * Histogram: the distribution of raw values in bins chosen in the core (Sturges,
 * Freedman–Diaconis, Scott, a count or explicit edges). A preset of the cartesian bar engine:
 * one touching bar per bin, so tooltips, keyboard, zoom and the data table work as in
 * `BarChart`. Bins of different widths are drawn as equal slots labelled with their range.
 *
 * ```tsx
 * <HistogramChart data={scores} valueKey="score" bins="freedman-diaconis" />
 * ```
 */
export function HistogramChart<T>(props: HistogramChartProps<T>): ReactElement {
  const {
    data,
    valueKey,
    series,
    bins,
    domain,
    normalize = 'count',
    stacked = false,
    binFormatter,
    onClick,
    onHover,
    yAxis,
    ...rest
  } = props;
  const { locale, messages } = useChartTexts(props);
  const [d0, d1] = domain ?? [];
  const seriesSig = (series as readonly HistogramSeries<object>[] | undefined)
    ?.map((s) => `${s.key}\u0001${s.label ?? ''}\u0001${s.color ?? ''}`)
    .join('\u0002');
  const binsSig = typeof bins === 'object' ? bins.join(',') : bins;

  const model = useMemo(() => {
    const configs = (series ?? []) as readonly HistogramSeries<object>[];
    let keys: string[];
    let columns: Float64Array[];
    if (configs.length) {
      keys = configs.map((s) => String(s.key));
      columns = configs.map((s) => numericColumn(data as readonly object[], s.key as never));
    } else if (valueKey) {
      keys = [String(valueKey)];
      columns = [numericColumn(data as readonly object[], valueKey as never)];
    } else {
      if (data.length && typeof data[0] !== 'number')
        devWarn('HistogramChart: pass "valueKey" or "series" when data holds rows.');
      keys = ['value'];
      columns = [
        Float64Array.from(data as readonly unknown[], (v) => (typeof v === 'number' ? v : NaN)),
      ];
    }
    const h = computeHistogram(columns, {
      ...(bins !== undefined ? { bins } : {}),
      ...(d0 !== undefined && d1 !== undefined ? { domain: [d0, d1] } : {}),
      normalize,
    });
    const t = h.thresholds;
    const edgeFormat = createTickFormat(Array.from(t.subarray(0, 2)), locale);
    const label = binFormatter ?? ((a: number, b: number) => `${edgeFormat(a)}–${edgeFormat(b)}`);
    const list: HistogramBin[] = [];
    const rows: Record<string, number | string>[] = [];
    for (let b = 0; b + 1 < t.length; b++) {
      const counts: Record<string, number> = {};
      const values: Record<string, number> = {};
      const row: Record<string, number | string> = {};
      keys.forEach((k, i) => {
        counts[k] = h.counts[i]?.[b] ?? 0;
        values[k] = h.values[i]?.[b] ?? 0;
        row[k] = values[k];
      });
      const text = label(t[b] as number, t[b + 1] as number);
      row[BIN] = text;
      list.push({
        index: b,
        x0: t[b] as number,
        x1: t[b + 1] as number,
        label: text,
        counts,
        values,
      });
      rows.push(row);
    }
    const seriesConfigs: SeriesConfig<Record<string, number>>[] = keys.map((k, i) => {
      const c = configs[i];
      return {
        key: k,
        label: c?.label ?? (configs.length ? k : (rest.label ?? messages.count)),
        ...((c?.color ?? (configs.length ? undefined : rest.color))
          ? { color: (c?.color ?? rest.color) as string }
          : {}),
      };
    });
    return { bins: list, rows, seriesConfigs, totals: h.totals };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    data,
    valueKey,
    seriesSig,
    binsSig,
    d0,
    d1,
    normalize,
    binFormatter,
    locale,
    messages,
    rest.label,
    rest.color,
  ]);

  const preset = useMemo<CartesianPreset>(
    () => ({
      kind: 'Histogram',
      type: 'bar',
      ...(stacked ? { stack: true, stackOffset: 'zero' as const } : {}),
      categoryLabel: messages.range,
      // Shares and densities: the counts behind them in the footer (single series).
      ...(normalize !== 'count' && model.seriesConfigs.length === 1
        ? {
            footer: (p: number) => {
              const bin = model.bins[p];
              const key = model.seriesConfigs[0]?.key;
              return bin && key !== undefined
                ? `${messages.count}: ${formatAuto(bin.counts[key], locale)}`
                : undefined;
            },
          }
        : {}),
    }),
    [stacked, messages, normalize, model, locale],
  );

  const valueFormatter =
    rest.valueFormatter ??
    (normalize === 'percent'
      ? (v: number) => formatPercent(v, locale)
      : normalize === 'density'
        ? (v: number) => formatAuto(v, locale)
        : undefined);
  const yOpts: boolean | YAxisOptions =
    yAxis === false
      ? false
      : {
          ...(normalize === 'count' ? { integer: true } : {}),
          ...(normalize === 'percent'
            ? { format: (v: number) => formatPercent(v, locale, 0) }
            : {}),
          ...(typeof yAxis === 'object' ? yAxis : {}),
        };
  const event = (e: { index: number; series: string | null; value: number | null }) => ({
    bin: model.bins[e.index] as HistogramBin,
    series: e.series,
    value: e.value,
  });

  return (
    <CartesianChart
      categoryGap={0.04}
      maxBarSize={Number.POSITIVE_INFINITY}
      barRadius={2}
      barGap={1}
      {...rest}
      {...(valueFormatter ? { valueFormatter } : {})}
      data={model.rows}
      xKey={BIN as never}
      xAxis={
        rest.xAxis === false
          ? false
          : { ...(typeof rest.xAxis === 'object' ? rest.xAxis : {}), type: 'category' }
      }
      yAxis={yOpts}
      series={model.seriesConfigs as never}
      {...(onClick ? { onClick: (e) => onClick(event(e)) } : {})}
      {...(onHover ? { onHover: (e) => onHover(e ? event(e) : null) } : {})}
      preset={preset}
    />
  );
}
