import { isBandScale, type AnyScale } from '@startupjafari/charts-core';
import { ChartReferenceArea, ChartReferenceLine } from '../components/ChartReference';
import { useStoreSelector } from '../hooks/useStoreSelector';
import type { InteractionState } from '../providers/ChartContext';
import type { ChartPlugin, ChartPluginLayerProps } from './types';

/** Corner or centre of a watermark. */
export type WatermarkPosition =
  'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/** Options of `watermarkPlugin`. */
export interface WatermarkOptions {
  /** The text (e.g. "Draft", "Confidential", a source line). */
  text: string;
  /** Where to draw it (default `'center'`). */
  position?: WatermarkPosition;
  /** Opacity 0–1 (default 0.08 in the centre, 0.5 in a corner). */
  opacity?: number;
  /** Font size, px (default: 15% of the plot height in the centre, 11 in a corner). */
  fontSize?: number;
  /** Rotation in degrees (default -20 in the centre, 0 in a corner). */
  rotate?: number;
  /** Any CSS colour (default: the theme's text colour). */
  color?: string;
  /** Plugin name (default `'watermark'`); give two watermarks different names. */
  name?: string;
}

/**
 * A watermark over the chart ("Draft", "Confidential", the data source). Drawn in the
 * foreground layer, so it is part of SVG, PNG and PDF exports.
 *
 * @experimental Built on the experimental plugin API.
 */
export function watermarkPlugin(options: WatermarkOptions): ChartPlugin {
  const position = options.position ?? 'center';
  const center = position === 'center';
  function Watermark({ chart }: ChartPluginLayerProps) {
    const { plot } = chart;
    const size = options.fontSize ?? (center ? Math.max(14, Math.round(plot.height * 0.15)) : 11);
    const inset = 6;
    const left = position.endsWith('left');
    const top = position.startsWith('top');
    const x = center
      ? plot.x + plot.width / 2
      : left
        ? plot.x + inset
        : plot.x + plot.width - inset;
    const y = center
      ? plot.y + plot.height / 2
      : top
        ? plot.y + inset + size * 0.8
        : plot.y + plot.height - inset;
    const rotate = options.rotate ?? (center ? -20 : 0);
    return (
      <text
        className="jc-watermark"
        x={x}
        y={y}
        textAnchor={center ? 'middle' : left ? 'start' : 'end'}
        dominantBaseline={center ? 'central' : undefined}
        transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
        style={{
          fill: options.color ?? 'var(--jc-text)',
          opacity: options.opacity ?? (center ? 0.08 : 0.5),
          fontSize: size,
          fontWeight: center ? 700 : 400,
          letterSpacing: center ? '0.04em' : undefined,
        }}
      >
        {options.text}
      </text>
    );
  }
  return { name: options.name ?? 'watermark', foreground: Watermark };
}

/** One band of `thresholdBandPlugin`, on the value axis. */
export interface ThresholdBand {
  /** Lower value (default: the bottom of the plot). */
  from?: number;
  /** Upper value (default: the top of the plot). */
  to?: number;
  /** Any CSS colour (default: the theme's reference-area colour). */
  color?: string;
  /** Fill opacity 0–1. */
  opacity?: number;
  /** Label drawn in the band. */
  label?: string;
}

/** A threshold line of `thresholdBandPlugin`. */
export interface ThresholdLine {
  /** Value on the value axis. */
  value: number;
  /** Label drawn at the line. */
  label?: string;
  /** Any CSS colour. */
  color?: string;
}

/** Options of `thresholdBandPlugin`. */
export interface ThresholdBandOptions {
  /** Bands on the value axis (target ranges, warning and critical zones). */
  bands?: readonly ThresholdBand[];
  /** Threshold lines. */
  lines?: readonly ThresholdLine[];
  /** Plugin name (default `'threshold-band'`). */
  name?: string;
}

/**
 * Value-axis bands and threshold lines under the data of cartesian charts (line, area, bar,
 * combo…), clipped to the plot. Other chart types ignore it, so it can be set once on a
 * `ChartProvider`. Built on `ChartReferenceArea` and `ChartReferenceLine`.
 *
 * @experimental Built on the experimental plugin API.
 */
export function thresholdBandPlugin(options: ThresholdBandOptions): ChartPlugin {
  function Bands({ chart }: ChartPluginLayerProps) {
    if (!chart.frame) return null;
    const clipId = `${chart.id}-threshold-clip`;
    return (
      <g className="jc-thresholds">
        <defs>
          <clipPath id={clipId}>
            <rect {...chart.plot} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {options.bands?.map((b, i) => (
            <ChartReferenceArea
              key={`b${i}`}
              {...(b.from !== undefined ? { y1: b.from } : {})}
              {...(b.to !== undefined ? { y2: b.to } : {})}
              {...(b.label ? { label: b.label } : {})}
              {...(b.color ? { color: b.color } : {})}
              {...(b.opacity !== undefined ? { opacity: b.opacity } : {})}
            />
          ))}
          {options.lines?.map((l, i) => (
            <ChartReferenceLine
              key={`l${i}`}
              y={l.value}
              {...(l.label ? { label: l.label } : {})}
              {...(l.color ? { color: l.color } : {})}
            />
          ))}
        </g>
      </g>
    );
  }
  return { name: options.name ?? 'threshold-band', background: Bands };
}

/** One marker of `eventMarkersPlugin`. */
export interface EventMarker {
  /** Position on the x/category axis: a timestamp, Date, ISO string, number or category. */
  x: number | string | Date;
  /** Short label at the top of the marker. */
  label: string;
  /** Any CSS colour (default: the theme's secondary text colour). */
  color?: string;
}

/** Options of `eventMarkersPlugin`. */
export interface EventMarkersOptions {
  /** The events (releases, incidents, campaigns). */
  events: readonly EventMarker[];
  /** Emphasise the marker next to the active item (default true). */
  highlight?: boolean;
  /** Plugin name (default `'event-markers'`). */
  name?: string;
}

function toPixel(scale: AnyScale, value: number | string | Date): number {
  if (isBandScale(scale)) {
    const i =
      typeof value === 'number' ? value - (scale.offset ?? 0) : scale.domain.indexOf(String(value));
    return i < 0 ? Number.NaN : scale.center(i);
  }
  const v =
    value instanceof Date ? value.getTime() : typeof value === 'string' ? Date.parse(value) : value;
  return scale.map(v);
}

const selectActive = (s: InteractionState) => s.active;

/**
 * Vertical markers with labels at x values (releases, incidents, campaigns) on cartesian
 * charts; the marker next to the hovered or focused item is emphasised. Other chart types
 * ignore it.
 *
 * @experimental Built on the experimental plugin API.
 */
export function eventMarkersPlugin(options: EventMarkersOptions): ChartPlugin {
  function Markers({ chart }: ChartPluginLayerProps) {
    const active = useStoreSelector(chart.store, selectActive);
    const { frame, plot } = chart;
    if (!frame) return null;
    const horizontal = frame.y.kind === 'band';
    const scale = horizontal ? frame.y : frame.x;
    const lo = horizontal ? plot.y : plot.x;
    const hi = horizontal ? plot.y + plot.height : plot.x + plot.width;
    const anchor = active ? (horizontal ? active.y : active.x) : null;
    const placed = options.events
      .map((e) => ({ e, p: toPixel(scale, e.x) }))
      .filter(({ p }) => Number.isFinite(p) && p >= lo - 0.5 && p <= hi + 0.5);
    let near = -1;
    if (anchor !== null && options.highlight !== false) {
      let best = 12; // px
      placed.forEach(({ p }, i) => {
        const d = Math.abs(p - anchor);
        if (d < best) {
          best = d;
          near = i;
        }
      });
    }
    return (
      <g className="jc-event-markers">
        {placed.map(({ e, p }, i) => {
          const on = i === near;
          const color = e.color ?? 'var(--jc-text-secondary)';
          const line = horizontal
            ? { x1: plot.x, x2: plot.x + plot.width, y1: p, y2: p }
            : { x1: p, x2: p, y1: plot.y, y2: plot.y + plot.height };
          return (
            <g key={`${i}:${e.label}`} data-active={on ? '' : undefined}>
              <line
                {...line}
                style={{
                  stroke: color,
                  strokeWidth: on ? 2 : 1,
                  strokeDasharray: on ? 'none' : '3 3',
                  opacity: on ? 1 : 0.7,
                }}
              />
              <text
                x={horizontal ? plot.x + plot.width - 4 : p + 4}
                y={horizontal ? p - 4 : plot.y + 10}
                textAnchor={horizontal ? 'end' : 'start'}
                style={{
                  fill: color,
                  fontSize: 11,
                  fontWeight: on ? 600 : 400,
                  paintOrder: 'stroke',
                  stroke: 'var(--jc-bg)',
                  strokeWidth: 3,
                }}
              >
                {e.label}
              </text>
            </g>
          );
        })}
      </g>
    );
  }
  return { name: options.name ?? 'event-markers', foreground: Markers };
}
