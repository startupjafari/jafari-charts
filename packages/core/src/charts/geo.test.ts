import { describe, expect, it } from 'vitest';
import {
  fitBox,
  prepareGeo,
  rawProjection,
  wrapLongitude,
  type GeoFeature,
} from '../geo/projection';
import type { PolygonMark, SymbolMark } from '../scene/marks';
import { buildGeoModel } from './geo';
import { resolveHeatmapColors } from './heatmap';

const RAD = Math.PI / 180;
const square = (w: number, s: number, e: number, n: number): number[][] => [
  [w, s],
  [e, s],
  [e, n],
  [w, n],
  [w, s],
];
const feature = (id: string, coordinates: unknown, type = 'Polygon'): GeoFeature => ({
  type: 'Feature',
  id,
  properties: { name: id },
  geometry: { type, coordinates },
});

/** Area of a projected lon/lat cell, by the shoelace formula on a dense outline. */
function cellArea(
  name: 'equalEarth' | 'albers' | 'mercator',
  lat: number,
  parallels?: [number, number],
) {
  const p = rawProjection(name, parallels);
  const pts: [number, number][] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) pts.push(p((-5 + (10 * i) / steps) * RAD, lat * RAD));
  for (let i = 0; i <= steps; i++) pts.push(p(5 * RAD, (lat + (10 * i) / steps) * RAD));
  for (let i = 0; i <= steps; i++) pts.push(p((5 - (10 * i) / steps) * RAD, (lat + 10) * RAD));
  for (let i = 0; i <= steps; i++) pts.push(p(-5 * RAD, (lat + 10 - (10 * i) / steps) * RAD));
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    a += (pts[j]![0] - pts[i]![0]) * (pts[j]![1] + pts[i]![1]);
  return Math.abs(a / 2);
}

describe('projections', () => {
  it('maps the origin to the origin and keeps east right, north up', () => {
    for (const name of ['equirectangular', 'mercator', 'equalEarth'] as const) {
      const p = rawProjection(name);
      expect(p(0, 0)[0]).toBeCloseTo(0, 12);
      expect(p(0, 0)[1]).toBeCloseTo(0, 12);
      expect(p(10 * RAD, 0)[0]).toBeGreaterThan(0);
      expect(p(0, 10 * RAD)[1]).toBeGreaterThan(0);
    }
    expect(rawProjection('mercator')(0, 45 * RAD)[1]).toBeCloseTo(
      Math.log(Math.tan((Math.PI * 3) / 8)),
      12,
    );
    // Clipped at ±85°: the poles stay finite.
    expect(Number.isFinite(rawProjection('mercator')(0, 90 * RAD)[1])).toBe(true);
  });

  it('preserves area with Equal Earth and Albers (Mercator does not)', () => {
    const ee = [0, 30, 60].map((lat) => cellArea('equalEarth', lat));
    // Ratio to the spherical area of the cell is constant.
    const sphere = (lat: number) => 10 * RAD * (Math.sin((lat + 10) * RAD) - Math.sin(lat * RAD));
    const k = ee.map((a, i) => a / sphere([0, 30, 60][i]!));
    expect(k[1]! / k[0]!).toBeCloseTo(1, 3);
    expect(k[2]! / k[0]!).toBeCloseTo(1, 3);
    const al = [20, 40].map((lat) => cellArea('albers', lat, [25, 50]) / sphere(lat));
    expect(al[1]! / al[0]!).toBeCloseTo(1, 3);
    const me = [0, 60].map((lat) => cellArea('mercator', lat) / sphere(lat));
    expect(me[1]! / me[0]!).toBeGreaterThan(3);
  });

  it('wraps longitudes', () => {
    expect(wrapLongitude(190)).toBe(-170);
    expect(wrapLongitude(-190)).toBe(170);
    expect(wrapLongitude(180)).toBe(-180);
  });
});

describe('prepareGeo', () => {
  it('winds holes against their outer ring and fits a box', () => {
    const donut = feature('donut', [square(0, 0, 10, 10), square(3, 3, 7, 7)]);
    const g = prepareGeo([donut], 'equirectangular');
    const s = g.shapes[0]!;
    const split = Array.from(s.xs).findIndex(Number.isNaN);
    expect(split).toBeGreaterThan(0);
    const area = (from: number, to: number) => {
      let a = 0;
      for (let i = from, j = to - 1; i < to; j = i++)
        a += (s.xs[j]! - s.xs[i]!) * (s.ys[j]! + s.ys[i]!);
      return a;
    };
    expect(Math.sign(area(0, split))).toBe(-Math.sign(area(split + 1, s.xs.length)));
    expect(s.area).toBeCloseTo((100 - 16) * RAD * RAD, 9);
    // North is up on screen (y down).
    expect(s.bbox[1]).toBeCloseTo(-10 * RAD, 9);
    const fit = fitBox(g.bbox, { x: 0, y: 0, width: 200, height: 100 }, 0);
    expect(s.bbox[0] * fit.scale + fit.tx).toBeCloseTo(50, 6);
    expect(s.bbox[3] * fit.scale + fit.ty).toBeCloseTo(100, 6);
  });

  it('cuts rings that cross the antimeridian after rotation', () => {
    // A box from 170°E to 170°W (spans the antimeridian when not rotated, 20° wide).
    const pacific = feature('p', [
      [
        [170, 0],
        [-170, 0],
        [-170, 10],
        [170, 10],
        [170, 0],
      ],
    ]);
    const plain = prepareGeo([pacific], 'equirectangular');
    // Without rotation it is cut in two (one piece each side).
    expect(Array.from(plain.shapes[0]!.xs).filter(Number.isNaN)).toHaveLength(1);
    expect(plain.shapes[0]!.area).toBeCloseTo(200 * RAD * RAD, 9);
    // Centred on 180° it is one piece in the middle.
    const rotated = prepareGeo([pacific], 'equirectangular', { rotate: 180 });
    const xs = Array.from(rotated.shapes[0]!.xs);
    expect(xs.some(Number.isNaN)).toBe(false);
    expect(Math.max(...xs) * (180 / Math.PI)).toBeCloseTo(10, 6);
    expect(Math.min(...xs) * (180 / Math.PI)).toBeCloseTo(-10, 6);
  });

  it('closes rings around a pole', () => {
    const cap = feature('cap', [
      [
        [-180, -70],
        [-90, -75],
        [0, -70],
        [90, -75],
        [180, -70],
        [-180, -70],
      ],
    ]);
    const g = prepareGeo([cap], 'equirectangular', { rotate: 30 });
    const s = g.shapes[0]!;
    expect(s.area).toBeGreaterThan(0);
    // The cap reaches the pole (y = +90° on screen).
    expect(s.bbox[3]).toBeCloseTo(90 * RAD, 9);
  });

  it('reads multipolygons and collections and ignores other geometries', () => {
    const g = prepareGeo(
      [
        feature('m', [[square(0, 0, 1, 1)], [square(5, 5, 6, 6)]], 'MultiPolygon'),
        {
          geometry: {
            type: 'GeometryCollection',
            geometries: [{ type: 'Polygon', coordinates: [square(0, 0, 2, 2)] }],
          },
        },
        feature('pt', [1, 2], 'Point'),
        { geometry: null },
      ],
      'mercator',
    );
    expect(Array.from(g.shapes[0]!.xs).filter(Number.isNaN)).toHaveLength(1);
    expect(g.shapes[1]!.xs.length).toBeGreaterThan(0);
    expect(g.shapes[2]!.xs.length).toBe(0);
    expect(g.shapes[3]!.xs.length).toBe(0);
    const o = g.project(0, 0)!;
    expect(o[0]).toBeCloseTo(0, 12);
    expect(o[1]).toBeCloseTo(0, 12);
    expect(g.project(Number.NaN, 0)).toBeNull();
  });

  it('centres Albers on the data and densifies edges', () => {
    const g = prepareGeo([feature('k', [square(50, 40, 90, 55)])], 'albers');
    const s = g.shapes[0]!;
    // Central meridian = 70°E: the shape is symmetric around x = 0.
    expect(s.bbox[0]).toBeCloseTo(-s.bbox[2], 6);
    expect(s.xs.length).toBeGreaterThan(40);
  });
});

describe('buildGeoModel', () => {
  const features = [
    feature('A', [square(0, 0, 10, 10), square(3, 3, 7, 7)]),
    feature('B', [square(10, 0, 20, 10)]),
    feature('C', [square(20, 0, 30, 10)]),
  ];
  const prepared = prepareGeo(features, 'equirectangular');
  const values = Float64Array.of(10, 50, Number.NaN);
  const scale = resolveHeatmapColors(values, { buckets: 4 });

  it('fills regions by bucket and draws missing data neutral', () => {
    const m = buildGeoModel({ width: 300, height: 100, prepared, values, scale });
    const regions = m.marks.filter((x) => x.type === 'polygon') as PolygonMark[];
    expect(regions).toHaveLength(3);
    expect(Array.from(m.buckets)).toEqual([0, 3, -1]);
    expect(regions[2]?.series).toBe(4);
    expect(regions[2]?.fill).toBe('var(--jc-track)');
    expect(regions[1]?.stroke).toBe('var(--jc-bg)');
  });

  it('hit tests regions with holes and points above them', () => {
    const m = buildGeoModel({
      width: 300,
      height: 100,
      prepared,
      values,
      scale,
      padding: 0,
      points: { lon: Float64Array.of(25), lat: Float64Array.of(5), size: Float64Array.of(10) },
    });
    // 300 px for 30°: 10 px per degree, y from 10°N (0 px) to 0° (100 px).
    expect(m.hitTest(15, 50)).toBe(0); // inside A's ring
    expect(m.hitTest(50, 50)).toBe(-1); // A's hole
    expect(m.hitTest(150, 50)).toBe(1);
    expect(m.hitTest(250, 50)).toBe(3); // the point (features first, then points)
    expect(m.hitTest(280, 20)).toBe(2);
    expect(m.anchor(1).x).toBeCloseTo(150, 6);
    expect(m.neighbor(0, 'right')).toBe(1);
    expect(m.neighbor(1, 'left')).toBe(0);
    const pts = m.marks.find((x) => x.type === 'symbol') as SymbolMark;
    expect(pts.xs[0]).toBeCloseTo(250, 6);
    expect(m.activeMarks(1)[0]?.stroke).toBe('var(--jc-text)');
  });

  it('zooms with a view window and fits geographic bounds', () => {
    const full = buildGeoModel({ width: 300, height: 100, prepared, padding: 0 });
    const zoomed = buildGeoModel({
      width: 300,
      height: 100,
      prepared,
      padding: 0,
      view: { x: [100, 200], y: [0, 100] },
    });
    expect(zoomed.anchor(1).x).toBeCloseTo(150, 6);
    expect(zoomed.marks.filter((x) => x.type === 'polygon')).toHaveLength(1);
    expect(full.marks.filter((x) => x.type === 'polygon')[0]?.fill).toBe('var(--jc-track)');
    const fitted = buildGeoModel({
      width: 100,
      height: 100,
      prepared,
      padding: 0,
      fit: [
        [10, 0],
        [20, 10],
      ],
    });
    expect(fitted.anchor(1).x).toBeCloseTo(50, 6);
  });
});
