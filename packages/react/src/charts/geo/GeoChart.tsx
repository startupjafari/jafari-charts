import {
  access,
  formatAuto,
  toLabel,
  toNumber,
  type GeoBounds,
  type GeoFeature,
  type GeoFeatureCollection,
  type GeoProjectionName,
  type KeysMatching,
  type NumericKey,
} from '@startupjafari/charts-core';
import {
  buildGeoModel,
  heatmapCellStyle,
  prepareGeo,
  resolveHeatmapColors,
  type GeoModel,
  type ViewWindow,
} from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import type { LegendOptions } from '../../components/ChartLegend';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView } from '../../components/ChartView';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import { useZoomGestures, type ZoomAxis } from '../../internal/useZoomGestures';
import { viewAxis } from '../../internal/viewAxis';
import type { ActiveItem, ChartAdapter, TooltipRow } from '../../providers/ChartContext';
import {
  bucketLabels,
  cellCssColor,
  emptyItem,
  ScaleLegend,
  scaleFormatter,
  scaleSeries,
  useSingleSeriesMessages,
  type ScaleItem,
} from '../heatmap/shared';

/** A point (or bubble) of a geo chart. */
export interface GeoPointDatum {
  /** Longitude, degrees (east positive). */
  lon: number;
  /** Latitude, degrees (north positive). */
  lat: number;
  /** Name in tooltips and the data table. */
  name?: string;
  /** Size value: bubble areas are proportional to it. */
  value?: number | null;
}

/** Payload of hover and click callbacks of a geo chart. */
export interface GeoItemEvent<T, Q, P> {
  type: 'region' | 'point';
  /** Region id, or the point's index as a string. */
  id: string;
  name: string;
  /** The region's value (from `data`), or the point's value; null when missing. */
  value: number | null;
  /** The region's feature (regions only). */
  feature: GeoFeature<P> | null;
  /** The data row of the region, or the point. */
  datum: T | Q | null;
}

/** Props of `GeoChart`. */
export interface GeoChartProps<
  T extends object = Record<string, unknown>,
  Q extends GeoPointDatum = GeoPointDatum,
  P = Record<string, unknown>,
> extends BaseChartProps {
  /**
   * Regions: a GeoJSON FeatureCollection or a list of features (Polygon, MultiPolygon or
   * GeometryCollection geometries; positions are `[longitude, latitude]`). Bring your own:
   * the library ships no map data.
   */
  features: GeoFeatureCollection<P> | readonly GeoFeature<P>[];
  /** Values of the regions (choropleth): one row per region. */
  data?: readonly T[];
  /** Field of `data` with the region id (default `id`; region names match too). */
  idKey?: KeysMatching<T, string | number>;
  /** Field of `data` with the value (default `value`). */
  valueKey?: NumericKey<T>;
  /**
   * Id of a feature (default: `feature.id`, else `properties.id`, `iso_a3`, `ISO_A3`,
   * `name` or `NAME`).
   */
  featureId?: (feature: GeoFeature<P>, index: number) => string | number;
  /** Display name of a feature (default: `properties.name` or `NAME`, else the id). */
  featureName?: (feature: GeoFeature<P>, index: number) => string;
  /** `equalEarth` (equal-area world map, default), `equirectangular`, `mercator`, `albers`. */
  projection?: GeoProjectionName;
  /** Central meridian, degrees (default 0; Albers centres on the data). */
  rotate?: number;
  /** Standard parallels of the Albers projection, degrees (default: from the data). */
  parallels?: readonly [number, number];
  /** Fit this area, `[[west, south], [east, north]]` degrees (default: every feature). */
  fit?: GeoBounds;
  /** `sequential` (one hue, default) or `diverging` (around `midpoint`). */
  colorScale?: 'sequential' | 'diverging';
  /** Number of colour steps (default 5). */
  buckets?: number;
  /** Explicit ascending step boundaries (n thresholds → n + 1 steps). */
  thresholds?: readonly number[];
  /** Value domain of the colour scale (default: data extent). */
  domain?: readonly [number, number];
  /** Neutral value of the diverging scale (default 0). */
  midpoint?: number;
  /** Sequential hue (default: the first series colour). */
  color?: string;
  negativeColor?: string;
  positiveColor?: string;
  /** Concrete colour ramp, low → high. */
  colors?: readonly string[];
  /** Fill of regions without a value (default: the track token). */
  emptyColor?: string;
  /** Points or bubbles drawn over the regions. */
  points?: readonly Q[];
  /** Point diameter, px: a number, or `[min, max]` by `value` area (default 8, or [6, 36]). */
  pointSize?: number | readonly [number, number];
  /** Point colour (default: the second series colour, or the first without region values). */
  pointColor?: string;
  /** Formats values in tooltips, the legend and the data table. */
  valueFormatter?: (value: number) => string;
  /** Name of the value in tooltips (default "Value"). */
  valueLabel?: string;
  /**
   * Zoom and pan: Ctrl/⌘ + wheel or pinch zooms, drag pans a zoomed map, `+`/`-`/`0` on the
   * keyboard. `{ wheel: true }` zooms with a plain wheel. Default true.
   */
  zoom?: boolean | { wheel?: boolean | 'ctrl' };
  /** Tooltip of the active region or point: `false` hides it. */
  tooltip?: boolean | TooltipOptions;
  /** Colour-scale legend (shown when regions have values). */
  legend?: boolean | Omit<LegendOptions, 'render' | 'interactive'>;
  /** Called when the active region or point changes; `null` when the pointer leaves. */
  onHover?: (event: GeoItemEvent<T, Q, P> | null) => void;
  /** Called on a click, tap or Enter on a region or point. */
  onClick?: (event: GeoItemEvent<T, Q, P>) => void;
}

function prop(feature: GeoFeature<unknown>, ...names: string[]): unknown {
  const p = feature.properties as Record<string, unknown> | null | undefined;
  if (!p || typeof p !== 'object') return undefined;
  for (const n of names) if (p[n] !== undefined && p[n] !== null && p[n] !== '') return p[n];
  return undefined;
}

function defaultId(f: GeoFeature<unknown>, i: number): string {
  const v = f.id ?? prop(f, 'id', 'iso_a3', 'ISO_A3', 'name', 'NAME');
  return v === undefined ? String(i) : toLabel(v as string | number);
}

function defaultName(f: GeoFeature<unknown>, id: string): string {
  const v = prop(f, 'name', 'NAME', 'name_en', 'NAME_EN');
  return v === undefined ? id : String(v);
}

/**
 * Geo chart: a choropleth of user-supplied GeoJSON regions coloured by value, with an
 * optional layer of points or bubbles. Projections are fitted to the data and zoom and pan.
 */
export function GeoChart<
  T extends object = Record<string, unknown>,
  Q extends GeoPointDatum = GeoPointDatum,
  P = Record<string, unknown>,
>(props: GeoChartProps<T, Q, P>): ReactElement {
  const root = useChartRoot(props, { height: 400 });
  const messages = useSingleSeriesMessages(root.messages);
  const { locale } = root;
  const { data, points, valueFormatter, featureId, featureName } = props;
  const idKey = (props.idKey ?? 'id') as keyof T & string;
  const valueKey = (props.valueKey ?? 'value') as keyof T & string;
  const projection = props.projection ?? 'equalEarth';

  // ---- Regions and their values -------------------------------------------------------------
  const features = useMemo<readonly GeoFeature<P>[]>(
    () =>
      Array.isArray(props.features)
        ? props.features
        : ((props.features as GeoFeatureCollection<P>).features ?? []),
    [props.features],
  );
  const regions = useMemo(() => {
    const ids = features.map((f, i) =>
      featureId ? toLabel(featureId(f, i)) : defaultId(f as GeoFeature<unknown>, i),
    );
    const names = features.map((f, i) =>
      featureName ? featureName(f, i) : defaultName(f as GeoFeature<unknown>, ids[i] as string),
    );
    return { ids, names };
  }, [features, featureId, featureName]);
  const joined = useMemo(() => {
    const values = new Float64Array(features.length).fill(Number.NaN);
    const rows = new Int32Array(features.length).fill(-1);
    if (!data?.length) return { values, rows, any: false };
    const byId = new Map<string, number>();
    const byName = new Map<string, number>();
    regions.ids.forEach((id, i) => byId.has(id) || byId.set(id, i));
    regions.names.forEach((n, i) => byName.has(n) || byName.set(n, i));
    let any = false;
    data.forEach((row, r) => {
      const key = toLabel(access(row, idKey, r) as string | number);
      const i = byId.get(key) ?? byName.get(key);
      if (i === undefined) return;
      const v = toNumber(access(row, valueKey, r));
      if (!Number.isFinite(v)) return;
      // Several rows for one region add up.
      values[i] = Number.isFinite(values[i] as number) ? (values[i] as number) + v : v;
      if ((rows[i] as number) < 0) rows[i] = r;
      any = true;
    });
    return { values, rows, any };
  }, [features.length, data, regions, idKey, valueKey]);

  const scale = useMemo(
    () =>
      joined.any
        ? resolveHeatmapColors(joined.values, {
            ...(props.colorScale ? { scale: props.colorScale } : {}),
            ...(props.buckets !== undefined ? { buckets: props.buckets } : {}),
            ...(props.thresholds ? { thresholds: props.thresholds } : {}),
            ...(props.domain ? { domain: props.domain } : {}),
            ...(props.midpoint !== undefined ? { midpoint: props.midpoint } : {}),
            color: props.color ?? seriesColor(0),
            ...(props.negativeColor ? { negativeColor: props.negativeColor } : {}),
            ...(props.positiveColor ? { positiveColor: props.positiveColor } : {}),
            ...(props.colors ? { colors: props.colors } : {}),
            ...(props.emptyColor ? { emptyColor: props.emptyColor } : {}),
          })
        : null,
    [
      joined,
      props.colorScale,
      props.buckets,
      props.thresholds,
      props.domain,
      props.midpoint,
      props.color,
      props.negativeColor,
      props.positiveColor,
      props.colors,
      props.emptyColor,
    ],
  );

  // ---- Projection (independent of the size: resizing only refits) -------------------------
  const prepared = useMemo(
    () =>
      prepareGeo(features as readonly GeoFeature<unknown>[], projection, {
        ...(props.rotate !== undefined ? { rotate: props.rotate } : {}),
        ...(props.parallels ? { parallels: props.parallels } : {}),
      }),
    [features, projection, props.rotate, props.parallels],
  );

  // ---- Points ------------------------------------------------------------------------------
  const pointData = useMemo(() => {
    const list = points ?? [];
    const lon = Float64Array.from(list, (p) => toNumber(p.lon));
    const lat = Float64Array.from(list, (p) => toNumber(p.lat));
    const values = list.map((p) => toNumber(p.value));
    const size = props.pointSize;
    const sized = typeof size !== 'number' && values.some(Number.isFinite);
    let max = 0;
    let min = Number.POSITIVE_INFINITY;
    for (const v of values)
      if (Number.isFinite(v) && v > 0) {
        max = Math.max(max, v);
        min = Math.min(min, v);
      }
    const [lo, hi] = typeof size === 'number' ? [size, size] : (size ?? [6, 36]);
    // Areas proportional to the value, from zero (the smallest bubble may be below `lo`).
    const diameters = Float64Array.from(values, (v) => {
      if (!sized) return typeof size === 'number' ? size : 8;
      if (!(Number.isFinite(v) && v > 0) || max <= 0) return 0;
      return Math.max(lo, hi * Math.sqrt(v / max));
    });
    return { lon, lat, size: diameters, values, sized, min };
  }, [points, props.pointSize]);

  // A map of points only: fit the points.
  const fitBounds = useMemo<GeoBounds | null>(() => {
    if (props.fit) return props.fit;
    if (prepared.shapes.some((s) => s.xs.length) || !pointData.lon.length) return null;
    let w = 180;
    let s = 90;
    let e = -180;
    let n = -90;
    pointData.lon.forEach((x, i) => {
      const y = pointData.lat[i] as number;
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      w = Math.min(w, x);
      e = Math.max(e, x);
      s = Math.min(s, y);
      n = Math.max(n, y);
    });
    if (w > e) return null;
    const pad = Math.max(1, (e - w) * 0.1, (n - s) * 0.1);
    return [
      [Math.max(-180, w - pad), Math.max(-85, s - pad)],
      [Math.min(180, e + pad), Math.min(85, n + pad)],
    ];
  }, [props.fit, prepared, pointData]);

  const [view, setView] = useState<ViewWindow | null>(null);
  const pointColor = props.pointColor ?? (scale ? seriesColor(1) : seriesColor(0));
  const model: GeoModel = useMemo(
    () =>
      buildGeoModel({
        width: root.width,
        height: root.height,
        prepared,
        ...(scale ? { values: joined.values, scale } : {}),
        ...(pointData.lon.length ? { points: pointData } : {}),
        pointColor,
        fit: fitBounds,
        view,
      }),
    [root.width, root.height, prepared, scale, joined, pointData, pointColor, fitBounds, view],
  );

  const fmtValue = useCallback(
    (v: number) =>
      Number.isFinite(v) ? (valueFormatter ? valueFormatter(v) : formatAuto(v, locale)) : '',
    [valueFormatter, locale],
  );
  const valueLabel = props.valueLabel ?? messages.value;
  const nf = model.featureCount;

  const pointName = useCallback(
    (i: number) =>
      points?.[i]?.name ??
      `${formatAuto(pointData.lat[i] as number, locale)}, ${formatAuto(pointData.lon[i] as number, locale)}`,
    [points, pointData, locale],
  );

  const event = (a: ActiveItem | null): GeoItemEvent<T, Q, P> | null => {
    if (!a) return null;
    if (a.position >= nf) {
      const i = a.position - nf;
      const p = points?.[i];
      if (!p) return null;
      const v = pointData.values[i] as number;
      return {
        type: 'point',
        id: String(i),
        name: pointName(i),
        value: Number.isFinite(v) ? v : null,
        feature: null,
        datum: p,
      };
    }
    const f = features[a.position];
    if (!f) return null;
    const v = joined.values[a.position] as number;
    const row = joined.rows[a.position] as number;
    return {
      type: 'region',
      id: regions.ids[a.position] as string,
      name: regions.names[a.position] as string,
      value: Number.isFinite(v) ? v : null,
      feature: f,
      datum: row >= 0 && data ? (data[row] as T) : null,
    };
  };

  const adapter = useMemo<ChartAdapter>(() => {
    const total = nf + model.pointCount;
    const reachable: number[] = [];
    for (let p = 0; p < total; p++) if (model.drawn(p)) reachable.push(p);
    const item = (p: number): ActiveItem | null => {
      if (!model.drawn(p)) return null;
      const a = model.anchor(p);
      const bucket = p < nf ? (model.buckets[p] as number) : -1;
      const series =
        p >= nf
          ? scale
            ? scale.buckets.length + 1
            : 1
          : bucket >= 0
            ? bucket
            : (scale?.buckets.length ?? 0);
      return { position: p, series, x: a.x, y: a.y };
    };
    return {
      marks: model.marks,
      hitTest: (x, y) => item(model.hitTest(x, y)),
      tooltip: (a) => {
        if (a.position >= nf) {
          const i = a.position - nf;
          const v = pointData.values[i] as number;
          const rows: TooltipRow[] = Number.isFinite(v)
            ? [
                {
                  key: 'v',
                  label: valueLabel,
                  value: fmtValue(v),
                  color: pointColor,
                  kind: 'point',
                  symbol: 'circle',
                },
              ]
            : [];
          return { title: pointName(i), rows };
        }
        const name = regions.names[a.position] ?? '';
        if (!scale) return { title: name, rows: [] };
        const b = model.buckets[a.position] as number;
        const v = joined.values[a.position] as number;
        return {
          title: name,
          rows: [
            {
              key: 'v',
              label: valueLabel,
              value: Number.isFinite(v) ? fmtValue(v) : messages.noData,
              color: cellCssColor(heatmapCellStyle(scale, b)),
              kind: 'bar',
            },
          ],
        };
      },
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => {
        if (!reachable.length) return null;
        if (key === 'first' || !a)
          return item(key === 'last' ? (reachable.at(-1) as number) : (reachable[0] as number));
        if (key === 'last') return item(reachable.at(-1) as number);
        const dir = key === 'next' ? 'right' : key === 'prev' ? 'left' : key;
        const next = model.neighbor(a.position, dir);
        return next >= 0 ? item(next) : a;
      },
      itemAt: (p) => item(p),
      pointCount: reachable.length,
    };
  }, [
    model,
    nf,
    scale,
    pointData,
    pointColor,
    pointName,
    regions,
    joined,
    fmtValue,
    valueLabel,
    messages.noData,
  ]);

  // ---- Legend --------------------------------------------------------------------------------
  const thresholds = Boolean(props.thresholds?.length);
  const legendItems = useMemo(() => {
    if (!scale) return { items: [] as ScaleItem[], extra: [] as ScaleItem[] };
    const ranges = bucketLabels(scale, valueFormatter, locale, thresholds);
    const items: ScaleItem[] = scale.buckets.map((b, i) => ({
      slot: i,
      label: ranges[i] ?? '',
      fill: b.fill,
      ...(b.fillOpacity !== undefined ? { fillOpacity: b.fillOpacity } : {}),
    }));
    let missing = false;
    for (let i = 0; i < nf; i++) if ((model.buckets[i] as number) < 0) missing = true;
    const extra = missing ? [emptyItem(scale, scale.buckets.length, messages.noData)] : [];
    return { items, extra };
  }, [scale, valueFormatter, locale, thresholds, nf, model.buckets, messages.noData]);
  const series = useMemo(
    () => scaleSeries([...legendItems.items, ...legendItems.extra]),
    [legendItems],
  );

  const table = useMemo<DataTable>(() => {
    const rows: string[][] = [];
    const withValues = Boolean(scale) || pointData.values.some(Number.isFinite);
    if (scale || !points?.length)
      regions.names.forEach((name, i) =>
        rows.push(withValues ? [name, fmtValue(joined.values[i] as number)] : [name]),
      );
    pointData.lon.forEach((_, i) =>
      rows.push(
        withValues ? [pointName(i), fmtValue(pointData.values[i] as number)] : [pointName(i)],
      ),
    );
    return { columns: withValues ? [messages.category, valueLabel] : [messages.category], rows };
  }, [
    scale,
    points,
    regions,
    joined,
    pointData,
    pointName,
    fmtValue,
    messages.category,
    valueLabel,
  ]);

  // ---- Zoom and pan ------------------------------------------------------------------------
  const plot = model.plot;
  const empty = nf === 0 && model.pointCount === 0;
  const zoomOn = props.zoom !== false && !empty;
  const axes: ZoomAxis[] = zoomOn
    ? (['x', 'y'] as const).map((dim) => viewAxis(dim, plot, view, setView))
    : [];
  const gestures = useZoomGestures({
    root,
    plot,
    axes,
    zoom: zoomOn ? (typeof props.zoom === 'object' ? props.zoom : {}) : null,
    brush: null,
  });

  const morphKey = useMemo(() => [prepared, scale, pointData], [prepared, scale, pointData]);

  const tooltipOpts =
    props.tooltip === false
      ? false
      : props.tooltip === true || props.tooltip === undefined
        ? {}
        : props.tooltip;
  const legendBase =
    props.legend === false
      ? null
      : props.legend === true || props.legend === undefined
        ? {}
        : props.legend;
  const legendFmt = scale ? scaleFormatter(scale, valueFormatter, locale) : null;
  const legendOpts: false | LegendOptions =
    legendBase && scale && legendFmt && series.length > 1
      ? {
          ...legendBase,
          render: () => (
            <ScaleLegend
              items={legendItems.items}
              extra={legendItems.extra}
              start={legendFmt(scale.domain[0])}
              end={legendFmt(scale.domain[1])}
              {...(legendBase.position ? { position: legendBase.position } : {})}
              {...(legendBase.align ? { align: legendBase.align } : {})}
            />
          ),
        }
      : false;

  return (
    <ChartView
      root={{ ...root, messages }}
      base={props}
      kind="Geo chart"
      adapter={adapter}
      frame={null}
      plot={plot}
      series={series}
      toggleSeries={noop}
      labels={model.labels}
      empty={empty}
      tooltip={tooltipOpts}
      legend={legendOpts}
      table={table}
      dimOnActive
      clip
      // Zoom and pan draw at once; new data or a new projection morphs.
      morphKey={morphKey}
      {...(gestures.handlers ? { surfaceHandlers: gestures.handlers } : {})}
      controls={gestures.controls}
      onActiveChange={(a) => props.onHover?.(event(a))}
      onItemClick={(a) => {
        const e = event(a);
        if (e) props.onClick?.(e);
      }}
    />
  );
}

function noop() {}
