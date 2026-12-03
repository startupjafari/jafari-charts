import { fitBox, type GeoBounds, type GeoFit, type PreparedGeo } from '../geo/projection';
import type { Mark, PolygonMark, SymbolMark, TextMark } from '../scene/marks';
import type { Rect } from '../types';
import { heatmapCellStyle, type HeatmapColorScale } from './heatmap';

// ---------------------------------------------------------------------------------------------
// Geo chart model: choropleth regions (prepared GeoJSON) plus a point / bubble layer
// ---------------------------------------------------------------------------------------------

/** Visible window in fitted pixels (zoom and pan). @internal */
export interface ViewWindow {
  x: readonly [number, number];
  y: readonly [number, number];
}

/** @internal */
export interface GeoSpec {
  width: number;
  height: number;
  prepared: PreparedGeo;
  /** Value per feature (NaN = no data); omit for a plain base map. */
  values?: Float64Array;
  /** Colour scale of the values (from `resolveHeatmapColors`). */
  scale?: HeatmapColorScale;
  /** Fill of features without a value scale (default `var(--jc-track)`). */
  baseFill?: string;
  /** Points: longitude, latitude (degrees) and diameter (px) per point. */
  points?: { lon: Float64Array; lat: Float64Array; size: Float64Array };
  pointColor?: string;
  /** Fit this geographic rectangle instead of every feature. */
  fit?: GeoBounds | null;
  /** Zoom window in fitted pixels; null = everything. */
  view?: ViewWindow | null;
  /** Space around the fitted map, px (default 8). */
  padding?: number;
}

/**
 * Item positions: features `0 … features − 1`, then points.
 *
 * @internal
 */
export interface GeoModel {
  plot: Rect;
  /** Plane → fitted pixels. */
  fit: GeoFit;
  /** Bucket per feature (-1 = no data). */
  buckets: Int32Array;
  /** Point positions on screen (NaN when outside the projection). */
  pointX: Float64Array;
  pointY: Float64Array;
  featureCount: number;
  pointCount: number;
  marks: Mark[];
  labels: TextMark[];
  hitTest(x: number, y: number): number;
  activeMarks(position: number): Mark[];
  anchor(position: number): { x: number; y: number };
  /** Nearest item in a direction (spatial keyboard navigation), or -1. */
  neighbor(position: number, direction: 'up' | 'down' | 'left' | 'right'): number;
  /** True when the item can be reached (drawn, with a finite anchor). */
  drawn(position: number): boolean;
}

/** @internal */
export function buildGeoModel(spec: GeoSpec): GeoModel {
  const plot: Rect = {
    x: 0,
    y: 0,
    width: Math.max(0, spec.width),
    height: Math.max(0, spec.height),
  };
  const { prepared } = spec;
  const box = spec.fit ? prepared.boundsBox(spec.fit) : prepared.bbox;
  const fit = fitBox(box, plot, spec.padding ?? 8);
  // Fitted pixels → screen (zoom window).
  const view = spec.view;
  const kx = view ? plot.width / Math.max(1e-9, view.x[1] - view.x[0]) : 1;
  const ky = view ? plot.height / Math.max(1e-9, view.y[1] - view.y[0]) : 1;
  const ox = view ? plot.x - view.x[0] * kx : 0;
  const oy = view ? plot.y - view.y[0] * ky : 0;
  const sx = fit.scale * kx;
  const sy = fit.scale * ky;
  const tx = fit.tx * kx + ox;
  const ty = fit.ty * ky + oy;

  const shapes = prepared.shapes;
  const featureCount = shapes.length;
  const scale = spec.scale;
  const values = spec.values;
  const buckets = new Int32Array(featureCount).fill(-1);
  if (scale && values)
    for (let i = 0; i < featureCount; i++) buckets[i] = scale.bucketOf(values[i] as number);
  const emptySlot = scale ? scale.buckets.length : 0;

  // ---- Regions ---------------------------------------------------------------------------
  const screen = shapes.map((s) => {
    const xs = new Float64Array(s.xs.length);
    const ys = new Float64Array(s.ys.length);
    for (let i = 0; i < xs.length; i++) {
      xs[i] = (s.xs[i] as number) * sx + tx;
      ys[i] = (s.ys[i] as number) * sy + ty;
    }
    const [x0, y0, x1, y1] = s.bbox;
    return {
      xs,
      ys,
      x0: x0 * sx + tx,
      y0: y0 * sy + ty,
      x1: x1 * sx + tx,
      y1: y1 * sy + ty,
      cx: (s.centroid[0] as number) * sx + tx,
      cy: (s.centroid[1] as number) * sy + ty,
    };
  });
  const visible = (i: number) => {
    const s = screen[i];
    if (!s || !s.xs.length) return false;
    return !(
      s.x1 <= plot.x ||
      s.x0 >= plot.x + plot.width ||
      s.y1 <= plot.y ||
      s.y0 >= plot.y + plot.height
    );
  };
  const regionStyle = (i: number) => {
    if (!scale) return { fill: spec.baseFill ?? 'var(--jc-track)' };
    const st = heatmapCellStyle(scale, buckets[i] as number);
    // Dashed outlines of "no data" in diverging scales stay; otherwise borders are gaps.
    return st;
  };
  const regionMark = (i: number, key: string): PolygonMark => {
    const s = screen[i] as (typeof screen)[number];
    const st = regionStyle(i);
    const b = buckets[i] as number;
    return {
      type: 'polygon',
      key,
      xs: s.xs,
      ys: s.ys,
      closed: true,
      ...st,
      ...(st.stroke ? {} : { stroke: 'var(--jc-bg)', strokeWidth: 1 }),
      series: b >= 0 ? b : emptySlot,
      index: i,
      enter: { opacity: 0 },
    };
  };
  const marks: Mark[] = [];
  for (let i = 0; i < featureCount; i++) if (visible(i)) marks.push(regionMark(i, `f|${i}`));

  // ---- Points ----------------------------------------------------------------------------
  const pts = spec.points;
  const pointCount = pts ? Math.min(pts.lon.length, pts.lat.length) : 0;
  const pointX = new Float64Array(pointCount).fill(Number.NaN);
  const pointY = new Float64Array(pointCount).fill(Number.NaN);
  const pointColor = spec.pointColor ?? 'var(--jc-series-1)';
  const pointSeries = emptySlot + 1;
  if (pts) {
    for (let i = 0; i < pointCount; i++) {
      const p = prepared.project(pts.lon[i] as number, pts.lat[i] as number);
      if (!p) continue;
      pointX[i] = p[0] * sx + tx;
      pointY[i] = p[1] * sy + ty;
    }
    // Larger bubbles first, so small ones stay on top and reachable.
    const order = Array.from({ length: pointCount }, (_, i) => i).filter(
      (i) => Number.isFinite(pointX[i] as number) && ((pts.size[i] as number) || 0) > 0,
    );
    order.sort((a, b) => (pts.size[b] as number) - (pts.size[a] as number) || a - b);
    if (order.length) {
      const mark: SymbolMark = {
        type: 'symbol',
        key: 'points',
        xs: Float64Array.from(order, (i) => pointX[i] as number),
        ys: Float64Array.from(order, (i) => pointY[i] as number),
        size: Float64Array.from(order, (i) => pts.size[i] as number),
        indices: Uint32Array.from(order),
        shape: 'circle',
        fill: pointColor,
        fillOpacity: 0.72,
        stroke: 'var(--jc-bg)',
        strokeWidth: 1.5,
        series: pointSeries,
        enter: { size: 0 },
      };
      marks.push(mark);
    }
  }

  // ---- Queries ---------------------------------------------------------------------------
  const inside = (xs: Float64Array, ys: Float64Array, x: number, y: number) => {
    // Even–odd over every ring (rings are NaN-separated).
    let hit = false;
    let start = 0;
    const n = xs.length;
    for (let k = 0; k <= n; k++) {
      if (k < n && Number.isFinite(xs[k] as number)) continue;
      for (let i = start, j = k - 1; i < k; j = i++) {
        const xi = xs[i] as number;
        const yi = ys[i] as number;
        const xj = xs[j] as number;
        const yj = ys[j] as number;
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
      }
      start = k + 1;
    }
    return hit;
  };
  const hitPoint = (x: number, y: number): number => {
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < pointCount; i++) {
      const px = pointX[i] as number;
      const py = pointY[i] as number;
      if (!Number.isFinite(px)) continue;
      const r = Math.max(4, ((pts?.size[i] as number) || 0) / 2 + 2);
      const d = Math.hypot(px - x, py - y);
      // Prefer the smallest bubble the pointer is in (they are drawn on top).
      if (d <= r && r - d >= 0 && (best < 0 || r < bestD)) {
        best = i;
        bestD = r;
      }
    }
    return best;
  };
  const hitTest = (x: number, y: number): number => {
    if (x < plot.x || x > plot.x + plot.width || y < plot.y || y > plot.y + plot.height) return -1;
    const p = hitPoint(x, y);
    if (p >= 0) return featureCount + p;
    for (let i = featureCount - 1; i >= 0; i--) {
      const s = screen[i] as (typeof screen)[number];
      if (!s.xs.length || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue;
      if (inside(s.xs, s.ys, x, y)) return i;
    }
    return -1;
  };

  const anchor = (p: number) => {
    if (p >= featureCount) {
      const i = p - featureCount;
      return { x: pointX[i] as number, y: pointY[i] as number };
    }
    const s = screen[p];
    return s ? { x: s.cx, y: s.cy } : { x: Number.NaN, y: Number.NaN };
  };
  const drawn = (p: number) => {
    if (p < 0 || p >= featureCount + pointCount) return false;
    const a = anchor(p);
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) return false;
    return p >= featureCount ? true : visible(p);
  };

  return {
    plot,
    fit,
    buckets,
    pointX,
    pointY,
    featureCount,
    pointCount,
    marks,
    labels: [],
    hitTest,
    activeMarks(p) {
      if (p >= featureCount) {
        const i = p - featureCount;
        if (!pts || !Number.isFinite(pointX[i] as number)) return [];
        return [
          {
            type: 'symbol',
            key: `active|p|${i}`,
            xs: Float64Array.of(pointX[i] as number),
            ys: Float64Array.of(pointY[i] as number),
            size: ((pts.size[i] as number) || 0) + 4,
            shape: 'circle',
            fill: pointColor,
            stroke: 'var(--jc-bg)',
            strokeWidth: 2,
            series: pointSeries,
          },
        ];
      }
      if (!screen[p]?.xs.length) return [];
      const m = regionMark(p, `active|f|${p}`);
      return [
        { ...m, stroke: 'var(--jc-text)', strokeWidth: 1.5, dash: undefined, enter: undefined },
      ];
    },
    anchor,
    neighbor(p, direction) {
      const a = anchor(p);
      if (!Number.isFinite(a.x)) return -1;
      let best = -1;
      let bestScore = Number.POSITIVE_INFINITY;
      for (let q = 0; q < featureCount + pointCount; q++) {
        if (q === p || !drawn(q)) continue;
        const b = anchor(q);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const along =
          direction === 'right' ? dx : direction === 'left' ? -dx : direction === 'down' ? dy : -dy;
        const across = direction === 'left' || direction === 'right' ? Math.abs(dy) : Math.abs(dx);
        if (along <= 0.5) continue;
        const score = along + across * 2;
        if (score < bestScore) {
          bestScore = score;
          best = q;
        }
      }
      return best;
    },
    drawn,
  };
}
