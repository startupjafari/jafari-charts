import {
  formatAuto,
  formatCompact,
  formatPercent,
  numericColumn,
  type Mark,
  type NumericKey,
} from '@startupjafari/charts-core';
import { cssVar } from '@startupjafari/charts-themes';
import { useMemo, type ReactElement } from 'react';
import { useChartTexts } from '../../internal/useChartTexts';
import type { TooltipRow } from '../../providers/ChartContext';
import { CartesianChart, type CartesianPreset } from './CartesianChart';
import type { BarOptions, CartesianChartProps, ChartItemEvent, YAxisOptions } from './types';

/** Payload of `onClick` and `onHover` of `CandlestickChart`. */
export interface CandlestickEvent<T> extends ChartItemEvent<T> {
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  /** Traded volume, null without `volumeKey`. */
  volume: number | null;
}

/** Props of `CandlestickChart`. */
export interface CandlestickChartProps<T extends object>
  extends
    Omit<
      CartesianChartProps<T>,
      | 'yKey'
      | 'series'
      | 'curve'
      | 'dots'
      | 'differentiate'
      | 'downsample'
      | 'y2Axis'
      | 'onClick'
      | 'onHover'
    >,
    Omit<BarOptions, 'labels'> {
  /** Opening value of each period. */
  openKey: NumericKey<T>;
  /** Highest value of each period. */
  highKey: NumericKey<T>;
  /** Lowest value of each period. */
  lowKey: NumericKey<T>;
  /** Closing value of each period (also the `value` of events). */
  closeKey: NumericKey<T>;
  /** Traded volume: bars along the bottom of the plot, coloured like their candle. */
  volumeKey?: NumericKey<T>;
  /** Share of the plot height the tallest volume bar takes (default 0.2). */
  volumeHeight?: number;
  /** Colours of rising (close ≥ open) and falling candles (default: the positive/negative tokens). */
  colors?: { up?: string; down?: string };
  /** Formats volumes in tooltips and the data table (default: compact numbers). */
  volumeFormatter?: (value: number) => string;
  /** Called on a click, tap or Enter on a candle. */
  onClick?: (event: CandlestickEvent<T>) => void;
  /** Called when the active candle changes; `null` when the pointer leaves. */
  onHover?: (event: CandlestickEvent<T> | null) => void;
}

/**
 * Candlestick (OHLC) chart: a body from open to close and a wick from low to high per period,
 * rising candles in the theme's positive colour and falling ones in the negative colour, with
 * optional volume bars. A preset of the cartesian bar engine (floating bars with whiskers) on a
 * time or category axis, so tooltips, keyboard, zoom, brush and `syncId` work as in `BarChart`.
 *
 * ```tsx
 * <CandlestickChart data={prices} xKey="date" openKey="open" highKey="high" lowKey="low"
 *   closeKey="close" volumeKey="volume" zoom />
 * ```
 */
export function CandlestickChart<T extends object>(props: CandlestickChartProps<T>): ReactElement {
  const {
    data,
    openKey,
    highKey,
    lowKey,
    closeKey,
    volumeKey,
    volumeHeight = 0.2,
    colors,
    volumeFormatter,
    onClick,
    onHover,
    yAxis,
    ...rest
  } = props;
  const { locale, messages } = useChartTexts(props);
  const up = colors?.up ?? cssVar('positive');
  const down = colors?.down ?? cssVar('negative');

  const columns = useMemo(() => {
    const open = numericColumn(data, openKey);
    const high = numericColumn(data, highKey);
    const low = numericColumn(data, lowKey);
    const close = numericColumn(data, closeKey);
    const volume = volumeKey ? numericColumn(data, volumeKey) : null;
    const n = data.length;
    const top = new Float64Array(n);
    const bottom = new Float64Array(n);
    const lo = new Float64Array(n);
    const hi = new Float64Array(n);
    const rising: boolean[] = [];
    for (let i = 0; i < n; i++) {
      const o = open[i] as number;
      const c = close[i] as number;
      top[i] = Math.max(o, c);
      bottom[i] = Math.min(o, c);
      // Missing high/low: the wick spans the body.
      const h = high[i] as number;
      const l = low[i] as number;
      hi[i] = Number.isFinite(h) ? Math.max(h, top[i] as number) : (top[i] as number);
      lo[i] = Number.isFinite(l) ? Math.min(l, bottom[i] as number) : (bottom[i] as number);
      rising.push(!(c < o));
    }
    return { open, high, low, close, volume, top, bottom, lo, hi, rising };
  }, [data, openKey, highKey, lowKey, closeKey, volumeKey]);

  const { valueFormatter } = rest;
  const preset = useMemo<CartesianPreset>(() => {
    const { open, close, volume, top, bottom, lo, hi, rising } = columns;
    const fmt = (v: number) =>
      !Number.isFinite(v)
        ? '—'
        : valueFormatter
          ? valueFormatter(v, String(closeKey))
          : formatAuto(v, locale);
    const fmtVolume = (v: number) =>
      !Number.isFinite(v) ? '—' : volumeFormatter ? volumeFormatter(v) : formatCompact(v, locale);
    const candleColors = rising.map((r) => (r ? up : down));
    const rows = (i: number): TooltipRow[] => {
      const color = candleColors[i] ?? up;
      const row = (key: string, label: string, value: string, swatch = false): TooltipRow => ({
        key,
        label,
        value,
        color: swatch ? color : 'transparent',
        kind: 'bar',
      });
      const o = open[i] as number;
      const c = close[i] as number;
      const change = c - o;
      const out = [
        row('open', messages.open, fmt(o), true),
        row('high', messages.high, fmt(hi[i] as number)),
        row('low', messages.low, fmt(lo[i] as number)),
        row('close', messages.close, fmt(c)),
        row(
          'change',
          messages.change,
          Number.isFinite(change)
            ? `${change > 0 ? '+' : ''}${fmt(change)}${
                o ? ` (${change > 0 ? '+' : ''}${formatPercent(change / o, locale)})` : ''
              }`
            : '—',
        ),
      ];
      if (volume) out.push(row('volume', messages.volume, fmtVolume(volume[i] as number)));
      return out;
    };
    const extraMarks = volume
      ? (
          model: Parameters<NonNullable<CartesianPreset['extraMarks']>>[0],
          index: (p: number) => number,
        ) => {
          const [v0, v1] = model.visible;
          let max = 0;
          for (let p = v0; p <= v1; p++) {
            const v = volume[index(p)] as number;
            if (Number.isFinite(v) && v > max) max = v;
          }
          if (!(max > 0)) return [];
          const plot = model.frame.plot;
          const floor = plot.y + plot.height;
          const out: Mark[] = [];
          for (let p = v0; p <= v1; p++) {
            const i = index(p);
            const v = volume[i] as number;
            const r = model.barRect(0, p);
            if (!r || !Number.isFinite(v) || v <= 0) continue;
            const h = Math.max(1, (v / max) * plot.height * Math.min(1, Math.max(0, volumeHeight)));
            out.push({
              type: 'rect',
              key: `vol|${p}`,
              x: r.x,
              y: floor - h,
              width: r.width,
              height: h,
              fill: candleColors[i] ?? up,
              fillOpacity: 0.28,
              series: -1,
              index: p,
              enter: { y: floor, height: 0 },
            });
          }
          return out;
        }
      : undefined;
    return {
      kind: 'Candlestick chart',
      type: 'bar',
      values: top,
      base: bottom,
      whiskers: { low: lo, high: hi },
      colors: candleColors,
      rows,
      ...(extraMarks ? { extraMarks } : {}),
    };
  }, [
    columns,
    up,
    down,
    messages,
    locale,
    valueFormatter,
    volumeFormatter,
    closeKey,
    volumeHeight,
  ]);

  const event = (e: ChartItemEvent<T>): CandlestickEvent<T> => {
    const v = (a: Float64Array | null) => {
      const x = a?.[e.index];
      return x !== undefined && Number.isFinite(x) ? x : null;
    };
    return {
      ...e,
      value: v(columns.close),
      open: v(columns.open),
      high: v(columns.high),
      low: v(columns.low),
      close: v(columns.close),
      volume: v(columns.volume),
    };
  };
  const yOpts: boolean | YAxisOptions =
    yAxis === false ? false : { includeZero: false, ...(typeof yAxis === 'object' ? yAxis : {}) };

  return (
    <CartesianChart<T>
      barRadius={1}
      maxBarSize={14}
      categoryGap={0.35}
      {...rest}
      data={data}
      yKey={closeKey}
      yAxis={yOpts}
      label={rest.label ?? messages.close}
      legend={rest.legend ?? false}
      {...(onClick ? { onClick: (e: ChartItemEvent<T>) => onClick(event(e)) } : {})}
      {...(onHover
        ? { onHover: (e: ChartItemEvent<T> | null) => onHover(e ? event(e) : null) }
        : {})}
      preset={preset}
    />
  );
}
