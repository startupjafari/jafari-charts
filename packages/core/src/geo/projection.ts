// ---------------------------------------------------------------------------------------------
// Map projections and GeoJSON preparation (no dependencies): equirectangular, Mercator,
// Equal Earth and Albers (conic equal-area); rotation with antimeridian cutting, ring
// orientation for the nonzero fill rule, and fit-to-extent.
// ---------------------------------------------------------------------------------------------

/** A GeoJSON position: `[longitude, latitude]` in degrees (extra values are ignored). */
export type GeoPosition = readonly number[];

/**
 * A GeoJSON geometry. `Polygon`, `MultiPolygon` and `GeometryCollection` are drawn as
 * regions; other types are ignored by the map layer. `type` is a plain string so that
 * JSON imported without `as const` type-checks.
 */
export interface GeoGeometry {
  type: string;
  coordinates?: unknown;
  geometries?: readonly GeoGeometry[];
}

/** A GeoJSON feature: a geometry with an optional id and properties. */
export interface GeoFeature<P = Record<string, unknown>> {
  type?: string;
  id?: string | number;
  properties?: P | null;
  geometry: GeoGeometry | null;
}

/** A GeoJSON feature collection. */
export interface GeoFeatureCollection<P = Record<string, unknown>> {
  type?: string;
  features: readonly GeoFeature<P>[];
}

/**
 * Built-in projections: `equirectangular` (plate carrée), `mercator` (conformal, clipped at
 * ±85°), `equalEarth` (equal-area world map) and `albers` (conic equal-area, for one country
 * or continent; standard parallels default to the data's latitude range).
 */
export type GeoProjectionName = 'equirectangular' | 'mercator' | 'equalEarth' | 'albers';

/** `[[west, south], [east, north]]` in degrees. */
export type GeoBounds = readonly [readonly [number, number], readonly [number, number]];

/** @internal */
export interface GeoProjectionOptions {
  /** Central meridian, degrees (default 0; Albers: the middle of the data). */
  rotate?: number;
  /** Albers standard parallels, degrees (default: a sixth inside the data's latitude range). */
  parallels?: readonly [number, number];
}

const RAD = Math.PI / 180;
const MERCATOR_MAX = 85.0511287798 * RAD;

/** A raw projection: radians in, unitless plane coordinates out (y up). @internal */
export type RawProjection = (lambda: number, phi: number) => [number, number];

/** @internal */
export function rawProjection(
  name: GeoProjectionName,
  parallels: readonly [number, number] = [29.5, 45.5],
): RawProjection {
  switch (name) {
    case 'mercator':
      return (l, p) => {
        const c = Math.max(-MERCATOR_MAX, Math.min(MERCATOR_MAX, p));
        return [l, Math.log(Math.tan(Math.PI / 4 + c / 2))];
      };
    case 'equalEarth': {
      // Šavrič, Patterson & Jenny (2018).
      const A1 = 1.340264;
      const A2 = -0.081106;
      const A3 = 0.000893;
      const A4 = 0.003796;
      const M = Math.sqrt(3) / 2;
      return (l, p) => {
        const t = Math.asin(M * Math.sin(p));
        const t2 = t * t;
        const t6 = t2 * t2 * t2;
        return [
          (l * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2))),
          t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2)),
        ];
      };
    }
    case 'albers': {
      const y0 = parallels[0] * RAD;
      const y1 = parallels[1] * RAD;
      const sy0 = Math.sin(y0);
      const n = (sy0 + Math.sin(y1)) / 2;
      if (Math.abs(n) < 1e-6) {
        // Parallels symmetric about the equator: the cylindrical equal-area limit.
        const c = Math.cos(y0) || 1;
        return (l, p) => [l * c, Math.sin(p) / c];
      }
      const c = 1 + sy0 * (2 * n - sy0);
      const r0 = Math.sqrt(c) / n;
      return (l, p) => {
        const r = Math.sqrt(Math.max(0, c - 2 * n * Math.sin(p))) / n;
        const a = l * n;
        return [r * Math.sin(a), r0 - r * Math.cos(a)];
      };
    }
    default:
      return (l, p) => [l, p];
  }
}

/** Longitude wrapped into [-180, 180). @internal */
export function wrapLongitude(lon: number): number {
  const w = (((lon + 180) % 360) + 360) % 360;
  return w - 180;
}

type Ring = Array<[number, number]>;

/** Polygons (outer ring first, then holes) of a geometry, in degrees. */
function polygonsOf(g: GeoGeometry | null | undefined, out: Ring[][]): void {
  if (!g) return;
  const ring = (r: unknown): Ring =>
    Array.isArray(r)
      ? (r as unknown[])
          .filter((p): p is number[] => Array.isArray(p) && p.length >= 2)
          .map((p) => [Number(p[0]), Number(p[1])] as [number, number])
          .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
      : [];
  if (g.type === 'Polygon' && Array.isArray(g.coordinates))
    out.push((g.coordinates as unknown[]).map(ring));
  else if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates))
    for (const p of g.coordinates as unknown[])
      if (Array.isArray(p)) out.push((p as unknown[]).map(ring));
  if (g.type === 'GeometryCollection' && Array.isArray(g.geometries))
    for (const c of g.geometries) polygonsOf(c, out);
}

/** Keeps the part of a ring with `lo ≤ lon ≤ hi` (Sutherland–Hodgman against two lines). */
function clipStrip(ring: Ring, lo: number, hi: number): Ring {
  const clip = (input: Ring, inside: (p: [number, number]) => boolean, edge: number): Ring => {
    const out: Ring = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i] as [number, number];
      const b = input[(i + 1) % input.length] as [number, number];
      const ina = inside(a);
      const inb = inside(b);
      if (ina) out.push(a);
      if (ina !== inb) {
        const t = (edge - a[0]) / (b[0] - a[0]);
        out.push([edge, a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  };
  return clip(
    clip(ring, (p) => p[0] >= lo, lo),
    (p) => p[0] <= hi,
    hi,
  );
}

/**
 * Rotates a ring to the central meridian and cuts it at the antimeridian: longitudes are
 * unwrapped along the ring, a ring around a pole is closed over the pole, and the result
 * is clipped to one, two or three copies of the [-180°, 180°] strip.
 */
function cutRing(ring: Ring, rotate: number): Ring[] {
  if (ring.length < 3) return [];
  const pts: Ring = [];
  let prev = Number.NaN;
  for (const [lon, lat] of ring) {
    let x = wrapLongitude(lon - rotate);
    if (Number.isFinite(prev)) {
      while (x - prev > 180) x -= 360;
      while (x - prev < -180) x += 360;
    }
    pts.push([x, lat]);
    prev = x;
  }
  const first = pts[0] as [number, number];
  const last = pts.at(-1) as [number, number];
  const turn = last[0] - first[0];
  if (Math.abs(Math.abs(turn) - 360) < 1e-6) {
    // Encircles a pole: close the ring along the pole line.
    let mean = 0;
    for (const p of pts) mean += p[1];
    const pole = mean < 0 ? -90 : 90;
    pts.push([last[0], pole], [first[0], pole]);
  }
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const p of pts) {
    min = Math.min(min, p[0]);
    max = Math.max(max, p[0]);
  }
  if (min >= -180 - 1e-9 && max <= 180 + 1e-9) return [pts];
  const out: Ring[] = [];
  for (const k of [-360, 0, 360]) {
    if (max + k < -180 || min + k > 180) continue;
    const piece = clipStrip(
      pts.map(([x, y]) => [x + k, y] as [number, number]),
      -180,
      180,
    );
    if (piece.length >= 3) out.push(piece);
  }
  return out;
}

/** Inserts points so no segment spans more than `step` degrees (curved projections). */
function densify(ring: Ring, step: number): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i] as [number, number];
    const b = ring[(i + 1) % ring.length] as [number, number];
    out.push(a);
    const d = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    if (d > step) {
      const k = Math.ceil(d / step);
      for (let j = 1; j < k; j++)
        out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
    }
  }
  return out;
}

/** Twice the signed area of a ring (positive = clockwise on screen, y down). */
function ringArea(xs: readonly number[], ys: readonly number[]): number {
  let a = 0;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++)
    a += ((xs[j] as number) - (xs[i] as number)) * ((ys[j] as number) + (ys[i] as number));
  return a;
}

/** A feature projected to plane units (y down), rings separated by NaN. @internal */
export interface GeoShape {
  xs: Float64Array;
  ys: Float64Array;
  /** Plane bounding box `[x0, y0, x1, y1]` (empty shapes: NaN). */
  bbox: [number, number, number, number];
  /** Centre of the largest outer ring, plane units. */
  centroid: [number, number];
  /** Area in plane units² (outer rings minus holes). */
  area: number;
}

/** @internal */
export interface PreparedGeo {
  shapes: GeoShape[];
  /** Plane bounding box of every shape `[x0, y0, x1, y1]` (NaN when empty). */
  bbox: [number, number, number, number];
  /** Projects a position to plane units (y down); null outside the projection. */
  project(lon: number, lat: number): [number, number] | null;
  /** Plane bounding box of a geographic rectangle. */
  boundsBox(bounds: GeoBounds): [number, number, number, number];
}

/** Longitude/latitude extent of features (rotated longitudes are not considered). */
function geoExtent(polys: Ring[][][]): [number, number, number, number] {
  let w = Number.POSITIVE_INFINITY;
  let s = Number.POSITIVE_INFINITY;
  let e = Number.NEGATIVE_INFINITY;
  let n = Number.NEGATIVE_INFINITY;
  for (const f of polys)
    for (const p of f)
      for (const r of p)
        for (const [x, y] of r) {
          w = Math.min(w, x);
          e = Math.max(e, x);
          s = Math.min(s, y);
          n = Math.max(n, y);
        }
  return [w, s, e, n];
}

/**
 * Projects GeoJSON features to plane units: one `GeoShape` per feature (empty for
 * geometries without polygons). Outer rings are wound clockwise and holes counter-clockwise
 * on screen, so the nonzero fill rule cuts the holes in SVG and canvas alike.
 *
 * @internal
 */
export function prepareGeo(
  features: readonly GeoFeature<unknown>[],
  name: GeoProjectionName,
  options: GeoProjectionOptions = {},
): PreparedGeo {
  const polys = features.map((f) => {
    const out: Ring[][] = [];
    polygonsOf(f.geometry, out);
    return out;
  });
  const [w, s, e, n] = geoExtent(polys);
  const hasExtent = Number.isFinite(w);
  const rotate =
    options.rotate ?? (name === 'albers' && hasExtent ? wrapLongitude((w + e) / 2) : 0);
  const parallels: readonly [number, number] =
    options.parallels ?? (hasExtent ? [s + (n - s) / 6, n - (n - s) / 6] : ([29.5, 45.5] as const));
  const raw = rawProjection(name, parallels);
  const curved = name === 'equalEarth' || name === 'albers';
  const project = (lon: number, lat: number): [number, number] | null => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    const [x, y] = raw(wrapLongitude(lon - rotate) * RAD, Math.max(-90, Math.min(90, lat)) * RAD);
    return Number.isFinite(x) && Number.isFinite(y) ? [x, -y] : null;
  };
  const projectRing = (r: Ring): { xs: number[]; ys: number[] } => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [lon, lat] of curved ? densify(r, 2) : r) {
      // Longitudes are already rotated and cut: project without wrapping again.
      const [x, y] = raw(lon * RAD, Math.max(-90, Math.min(90, lat)) * RAD);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      xs.push(x);
      ys.push(-y);
    }
    return { xs, ys };
  };

  let bx0 = Number.POSITIVE_INFINITY;
  let by0 = Number.POSITIVE_INFINITY;
  let bx1 = Number.NEGATIVE_INFINITY;
  let by1 = Number.NEGATIVE_INFINITY;
  const shapes = polys.map((feature): GeoShape => {
    const xs: number[] = [];
    const ys: number[] = [];
    let x0 = Number.POSITIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    let area = 0;
    let best = 0;
    let centroid: [number, number] = [Number.NaN, Number.NaN];
    for (const polygon of feature) {
      polygon.forEach((ring, k) => {
        const hole = k > 0;
        for (const piece of cutRing(ring, rotate)) {
          const p = projectRing(piece);
          if (p.xs.length < 3) continue;
          const a = ringArea(p.xs, p.ys);
          // Outer rings clockwise (positive), holes counter-clockwise.
          if (a < 0 !== hole) {
            p.xs.reverse();
            p.ys.reverse();
          }
          area += hole ? -Math.abs(a) / 2 : Math.abs(a) / 2;
          if (xs.length) {
            xs.push(Number.NaN);
            ys.push(Number.NaN);
          }
          let cx = 0;
          let cy = 0;
          for (let i = 0; i < p.xs.length; i++) {
            const x = p.xs[i] as number;
            const y = p.ys[i] as number;
            xs.push(x);
            ys.push(y);
            cx += x;
            cy += y;
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x);
            y1 = Math.max(y1, y);
          }
          if (!hole && Math.abs(a) > best) {
            best = Math.abs(a);
            centroid = polygonCentroid(p.xs, p.ys) ?? [cx / p.xs.length, cy / p.xs.length];
          }
        }
      });
    }
    if (xs.length) {
      bx0 = Math.min(bx0, x0);
      by0 = Math.min(by0, y0);
      bx1 = Math.max(bx1, x1);
      by1 = Math.max(by1, y1);
    }
    return {
      xs: Float64Array.from(xs),
      ys: Float64Array.from(ys),
      bbox: xs.length ? [x0, y0, x1, y1] : [Number.NaN, Number.NaN, Number.NaN, Number.NaN],
      centroid,
      area,
    };
  });

  return {
    shapes,
    bbox: Number.isFinite(bx0)
      ? [bx0, by0, bx1, by1]
      : [Number.NaN, Number.NaN, Number.NaN, Number.NaN],
    project,
    boundsBox([[west, south], [east, north]]) {
      let x0 = Number.POSITIVE_INFINITY;
      let y0 = Number.POSITIVE_INFINITY;
      let x1 = Number.NEGATIVE_INFINITY;
      let y1 = Number.NEGATIVE_INFINITY;
      const steps = 16;
      const span = east >= west ? east - west : east + 360 - west;
      for (let i = 0; i <= steps; i++)
        for (let j = 0; j <= steps; j++) {
          // The rectangle's edges (projected parallels and meridians may curve).
          if (i !== 0 && i !== steps && j !== 0 && j !== steps) continue;
          const p = project(west + (span * i) / steps, south + ((north - south) * j) / steps);
          if (!p) continue;
          x0 = Math.min(x0, p[0]);
          y0 = Math.min(y0, p[1]);
          x1 = Math.max(x1, p[0]);
          y1 = Math.max(y1, p[1]);
        }
      return [x0, y0, x1, y1];
    },
  };
}

/** Area centroid of a simple ring, or null when degenerate. */
function polygonCentroid(xs: readonly number[], ys: readonly number[]): [number, number] | null {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    const f = (xs[j] as number) * (ys[i] as number) - (xs[i] as number) * (ys[j] as number);
    a += f;
    cx += ((xs[j] as number) + (xs[i] as number)) * f;
    cy += ((ys[j] as number) + (ys[i] as number)) * f;
  }
  if (Math.abs(a) < 1e-12) return null;
  return [cx / (3 * a), cy / (3 * a)];
}

/** Uniform scale and offset that fit a plane box into a pixel rectangle. @internal */
export interface GeoFit {
  scale: number;
  tx: number;
  ty: number;
}

/** @internal */
export function fitBox(
  box: readonly [number, number, number, number],
  rect: { x: number; y: number; width: number; height: number },
  padding = 0,
): GeoFit {
  const [x0, y0, x1, y1] = box;
  const w = Math.max(0, rect.width - padding * 2);
  const h = Math.max(0, rect.height - padding * 2);
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (!Number.isFinite(bw) || !Number.isFinite(bh) || (bw <= 0 && bh <= 0))
    return { scale: 1, tx: rect.x + rect.width / 2, ty: rect.y + rect.height / 2 };
  const scale = Math.min(bw > 0 ? w / bw : Infinity, bh > 0 ? h / bh : Infinity);
  return {
    scale,
    tx: rect.x + padding + (w - bw * scale) / 2 - x0 * scale,
    ty: rect.y + padding + (h - bh * scale) / 2 - y0 * scale,
  };
}
