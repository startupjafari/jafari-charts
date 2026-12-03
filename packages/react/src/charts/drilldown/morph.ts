import {
  drawMark,
  drawSymbol,
  type ArcMark,
  type Mark,
  type PathSink,
  type RectMark,
} from '@startupjafari/charts-core';

/**
 * Geometry of the drill-down morph, independent of the chart type: any mark of a scene is
 * flattened to polygons through the same `drawMark` the renderers use, so every chart that
 * draws through the scene model morphs without knowing about drilling. The clicked shape is
 * cut into one piece per mark of the next level (sized like those marks) and each piece
 * flows into its mark; going up runs the same pieces backwards.
 */

/** A filled outline in stage pixels: x, y pairs. */
export type Points = Float64Array;

export interface MorphShape {
  pts: Points;
  color: string;
  opacity: number;
  /** Datum index of the mark (-1 when the mark stands for a whole series). */
  index: number;
  /** The mark the shape came from (offset by `ox`, `oy`), to cut arcs and rects exactly. */
  mark: Mark | null;
  ox: number;
  oy: number;
}

export interface MorphPair {
  from: Points;
  to: Points;
  fromColor: string;
  toColor: string;
  fromOpacity: number;
  toOpacity: number;
  /** 0…1: when the piece starts moving within the stagger window. */
  delay: number;
}

const TAU = Math.PI * 2;
/** Most points of one morphing outline (long lines are simplified to this). */
const MAX_POINTS = 480;

// ---- Flattening ------------------------------------------------------------------------

/** A path sink that records polylines instead of drawing them. */
class Flattener implements PathSink {
  readonly paths: number[][] = [];
  private cur: number[] | null = null;
  private x = 0;
  private y = 0;

  moveTo(x: number, y: number): void {
    this.cur = [x, y];
    this.paths.push(this.cur);
    this.x = x;
    this.y = y;
  }

  lineTo(x: number, y: number): void {
    if (!this.cur) return this.moveTo(x, y);
    if (Math.abs(x - this.x) > 1e-6 || Math.abs(y - this.y) > 1e-6) this.cur.push(x, y);
    this.x = x;
    this.y = y;
  }

  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    const x0 = this.x;
    const y0 = this.y;
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      this.lineTo(a * x0 + b * c1x + c * c2x + d * x, a * y0 + b * c1y + c * c2y + d * y);
    }
  }

  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw = false): void {
    // Canvas semantics: the sweep runs clockwise unless `ccw`, at most one full turn.
    let d = a1 - a0;
    if (!ccw && d < 0) d = (d % TAU) + TAU;
    if (ccw && d > 0) d = (d % TAU) - TAU;
    d = Math.max(-TAU, Math.min(TAU, d));
    const steps = Math.max(2, Math.min(120, Math.ceil((Math.abs(d) * r) / 4)));
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (d * i) / steps;
      this.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  }

  closePath(): void {
    this.cur = null;
  }
}

const bbox = (p: ArrayLike<number>) => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i] as number;
    const y = p[i + 1] as number;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
};

/** Signed area (positive for clockwise outlines in screen coordinates). */
export function signedArea(p: ArrayLike<number>): number {
  let s = 0;
  const n = p.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    s += (p[i] as number) * (p[j + 1] as number) - (p[j] as number) * (p[i + 1] as number);
  }
  return s / 2;
}

export const area = (p: ArrayLike<number>) => Math.abs(signedArea(p));

export function center(p: ArrayLike<number>): { x: number; y: number } {
  const b = bbox(p);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
}

/** An open polyline as a filled ribbon `width` wide (lines and rules morph as outlines). */
function ribbon(line: readonly number[], width: number): number[] {
  const n = line.length / 2;
  const h = Math.max(width, 1.5) / 2;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, i - 1);
    const q = Math.min(n - 1, i + 1);
    const dx = (line[q * 2] as number) - (line[p * 2] as number);
    const dy = (line[q * 2 + 1] as number) - (line[p * 2 + 1] as number);
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * h;
    const ny = (dx / len) * h;
    const x = line[i * 2] as number;
    const y = line[i * 2 + 1] as number;
    left.push(x + nx, y + ny);
    right.push(x - nx, y - ny);
  }
  for (let i = n - 1; i >= 0; i--) left.push(right[i * 2] as number, right[i * 2 + 1] as number);
  return left;
}

const paintColor = (paint: Mark['fill']): string | undefined => {
  if (typeof paint === 'string') return paint;
  if (paint && paint.stops.length) return paint.stops[Math.floor(paint.stops.length / 2)]?.color;
  return undefined;
};

/** Drops subpaths whose box lies inside another one's (donut holes, rings). */
function outerPaths(paths: number[][]): number[][] {
  const boxes = paths.map(bbox);
  return paths.filter((_, i) => {
    const a = boxes[i]!;
    return !boxes.some(
      (b, j) =>
        j !== i &&
        b.x0 <= a.x0 + 0.5 &&
        b.y0 <= a.y0 + 0.5 &&
        b.x1 >= a.x1 - 0.5 &&
        b.y1 >= a.y1 - 0.5 &&
        (b.x1 - b.x0) * (b.y1 - b.y0) > (a.x1 - a.x0) * (a.y1 - a.y0),
    );
  });
}

const closeLoop = (p: number[]) => {
  const n = p.length;
  if (n >= 4 && Math.abs(p[0]! - p[n - 2]!) < 1e-6 && Math.abs(p[1]! - p[n - 1]!) < 1e-6) {
    p.length = n - 2;
  }
  return p;
};

const offset = (p: number[], ox: number, oy: number): Points => {
  const out = new Float64Array(p.length);
  for (let i = 0; i < p.length; i += 2) {
    out[i] = (p[i] as number) + ox;
    out[i + 1] = (p[i + 1] as number) + oy;
  }
  return out;
};

/** Outlines of one mark, offset into stage pixels: one shape per drawn piece of it. */
export function markShapes(mark: Mark, ox: number, oy: number): MorphShape[] {
  const stroked = mark.type === 'line' || mark.type === 'rule';
  const color =
    (stroked ? (mark.stroke ?? paintColor(mark.fill)) : paintColor(mark.fill)) ?? 'currentColor';
  const opacity = (mark.opacity ?? 1) * ((stroked ? mark.strokeOpacity : mark.fillOpacity) ?? 1);
  const shape = (pts: number[], index: number, whole: Mark | null): MorphShape => ({
    pts: offset(pts, ox, oy),
    color,
    opacity,
    index,
    mark: whole,
    ox,
    oy,
  });

  if (mark.type === 'symbol') {
    // One shape per point, carrying the point's datum index.
    const out: MorphShape[] = [];
    const n = Math.min(mark.xs.length, mark.ys.length);
    for (let i = 0; i < n; i++) {
      const x = mark.xs[i] as number;
      const y = mark.ys[i] as number;
      const s = typeof mark.size === 'number' ? mark.size : (mark.size[i] as number);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !(s > 0)) continue;
      const f = new Flattener();
      drawSymbol(f, mark.shape, x, y, s);
      const p = f.paths.find((q) => q.length >= 6);
      if (p) out.push(shape(closeLoop(p), mark.indices ? (mark.indices[i] ?? i) : i, null));
    }
    return out;
  }

  const f = new Flattener();
  drawMark(f, mark);
  const index = mark.index ?? -1;
  if (stroked) {
    const w = mark.strokeWidth ?? 2;
    return f.paths.filter((p) => p.length >= 4).map((p) => shape(ribbon(p, w), index, null));
  }
  const paths = outerPaths(f.paths.map(closeLoop).filter((p) => p.length >= 6));
  return paths.map((p) => shape(p, index, paths.length === 1 ? mark : null));
}

/** Every outline of a scene, in drawing order. */
export function sceneShapes(marks: readonly Mark[], ox: number, oy: number): MorphShape[] {
  const out: MorphShape[] = [];
  for (const m of marks) {
    if (m.type === 'rect' && (m.width === 0 || m.height === 0)) continue;
    for (const s of markShapes(m, ox, oy)) if (s.pts.length >= 6) out.push(s);
  }
  return out;
}

/** A small round shape at a point (where there is no shape to morph from or into). */
export function dot(x: number, y: number, color: string, r = 4): MorphShape {
  const p: number[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    p.push(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  return { pts: Float64Array.from(p), color, opacity: 0, index: -1, mark: null, ox: 0, oy: 0 };
}

/** Whether a point lies inside an outline (even–odd). */
export function contains(p: Points, x: number, y: number): boolean {
  let inside = false;
  const n = p.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = p[i]!;
    const yi = p[i + 1]!;
    const xj = p[j]!;
    const yj = p[j + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The topmost shape under a point. */
export function shapeAt(shapes: readonly MorphShape[], x: number, y: number): MorphShape | null {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (contains(shapes[i]!.pts, x, y)) return shapes[i]!;
  }
  return null;
}

/**
 * A point inside an outline (its box centre when that is inside; otherwise the middle of the
 * widest run of the outline across the centre line — a donut slice's centre is in the hole).
 */
export function interiorPoint(p: Points): { x: number; y: number } {
  const c = center(p);
  if (contains(p, c.x, c.y)) return c;
  const b = bbox(p);
  let best: { x: number; y: number; w: number } | null = null;
  for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) {
    const y = b.y0 + (b.y1 - b.y0) * f;
    const xs: number[] = [];
    const n = p.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const yi = p[i + 1]!;
      const yj = p[j + 1]!;
      if (yi > y !== yj > y) xs.push(p[i]! + ((p[j]! - p[i]!) * (y - yi)) / (yj - yi));
    }
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const w = xs[k + 1]! - xs[k]!;
      if (!best || w > best.w) best = { x: (xs[k]! + xs[k + 1]!) / 2, y, w };
    }
    if (best) break;
  }
  return best ? { x: best.x, y: best.y } : c;
}

// ---- Cutting -----------------------------------------------------------------------------

export type Axis = 'x' | 'y';

/** The axis along which shapes are spread (bars side by side: x; horizontal bars: y). */
export function spreadAxis(shapes: readonly MorphShape[]): Axis {
  if (shapes.length < 2) return 'x';
  const cs = shapes.map((s) => center(s.pts));
  const variance = (k: 'x' | 'y') => {
    const m = cs.reduce((a, c) => a + c[k], 0) / cs.length;
    return cs.reduce((a, c) => a + (c[k] - m) ** 2, 0);
  };
  return variance('x') >= variance('y') ? 'x' : 'y';
}

/** Fractions (summing to 1) from weights, so no piece vanishes. */
function fractions(weights: readonly number[]): number[] {
  const total = weights.reduce((a, w) => a + Math.max(w, 0), 0);
  if (!(total > 0)) return weights.map(() => 1 / weights.length);
  const floor = total * 0.012;
  const ws = weights.map((w) => Math.max(w, floor));
  const sum = ws.reduce((a, w) => a + w, 0);
  return ws.map((w) => w / sum);
}

/** Keeps the part of a polygon on one side of an axis-aligned line (Sutherland–Hodgman). */
function clip(p: number[], axis: Axis, at: number, keepBelow: boolean): number[] {
  const k = axis === 'x' ? 0 : 1;
  const inside = (i: number) => (keepBelow ? p[i + k]! <= at : p[i + k]! >= at);
  const out: number[] = [];
  const n = p.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const a = inside(i);
    const b = inside(j);
    if (a) out.push(p[i]!, p[i + 1]!);
    if (a !== b) {
      const t = (at - p[i + k]!) / (p[j + k]! - p[i + k]!);
      out.push(p[i]! + (p[j]! - p[i]!) * t, p[i + 1]! + (p[j + 1]! - p[i + 1]!) * t);
    }
  }
  return out;
}

/**
 * Cuts a shape into pieces sized by `weights`, in order along `axis` (arcs: along their
 * sweep). Pie slices are cut into thinner slices, bars into thinner bars, anything else
 * into bands.
 */
export function cut(shape: MorphShape, weights: readonly number[], axis: Axis): Points[] {
  const fr = fractions(weights);
  const m = shape.mark;
  if (m?.type === 'arc') {
    const out: Points[] = [];
    let a = m.startAngle;
    const sweep = m.endAngle - m.startAngle;
    for (const f of fr) {
      const piece: ArcMark = {
        ...m,
        startAngle: a,
        endAngle: a + sweep * f,
        padding: 0,
        cornerRadius: 0,
      };
      a += sweep * f;
      const s = markShapes(piece, shape.ox, shape.oy)[0];
      out.push(s ? s.pts : shape.pts.slice(0, 6));
    }
    return out;
  }
  if (m?.type === 'rect') {
    const x = Math.min(m.x, m.x + m.width);
    const y = Math.min(m.y, m.y + m.height);
    const w = Math.abs(m.width);
    const h = Math.abs(m.height);
    const out: Points[] = [];
    let at = 0;
    for (const f of fr) {
      const piece: RectMark =
        axis === 'x'
          ? { ...m, x: x + w * at, y, width: w * f, height: h, radius: 0 }
          : { ...m, x, y: y + h * at, width: w, height: h * f, radius: 0 };
      at += f;
      const pts: number[] = [
        piece.x,
        piece.y,
        piece.x + piece.width,
        piece.y,
        piece.x + piece.width,
        piece.y + piece.height,
        piece.x,
        piece.y + piece.height,
      ];
      out.push(offset(pts, shape.ox, shape.oy));
    }
    return out;
  }
  const b = bbox(shape.pts);
  const lo = axis === 'x' ? b.x0 : b.y0;
  const len = (axis === 'x' ? b.x1 : b.y1) - lo;
  const src = Array.from(shape.pts);
  const out: Points[] = [];
  let at = 0;
  for (const f of fr) {
    const a = lo + len * at;
    const z = lo + len * (at + f);
    at += f;
    let p = clip(clip(src, axis, a, false), axis, z, true);
    if (p.length < 6) {
      const c = center(shape.pts);
      const mid = (a + z) / 2;
      const px = axis === 'x' ? mid : c.x;
      const py = axis === 'x' ? c.y : mid;
      p = [px, py, px, py, px, py];
    }
    out.push(Float64Array.from(p));
  }
  return out;
}

/** Shapes sorted along an axis (pieces cut in that order land on them in place). */
export function along(shapes: readonly MorphShape[], axis: Axis): MorphShape[] {
  return shapes
    .map((s) => ({ s, c: center(s.pts)[axis] }))
    .sort((a, b) => a.c - b.c)
    .map((e) => e.s);
}

/** Pieces in the given order or reversed, whichever travels less to the shapes. */
export function closestOrder(pieces: Points[], shapes: readonly MorphShape[]): Points[] {
  const dist = (ps: Points[]) =>
    ps.reduce((acc, p, i) => {
      const a = center(p);
      const b = center(shapes[i]!.pts);
      return acc + Math.hypot(a.x - b.x, a.y - b.y);
    }, 0);
  const reversed = pieces.slice().reverse();
  return dist(reversed) < dist(pieces) ? reversed : pieces;
}

// ---- Matching outlines --------------------------------------------------------------------

/**
 * Resamples a closed outline to `k` points evenly spaced along its perimeter as measured on
 * `metric` (by default the outline itself). Measured in each shape's own unit box, two
 * outlines correspond by how far round they are: corners of a thin bar meet the corners of
 * a wide one.
 */
export function resample(p: Points, k: number, metric: Points = p): Points {
  const n = p.length / 2;
  const m = metric;
  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    cum[i + 1] = cum[i]! + Math.hypot(m[j * 2]! - m[i * 2]!, m[j * 2 + 1]! - m[i * 2 + 1]!);
  }
  const total = cum[n]!;
  const out = new Float64Array(k * 2);
  let e = 0;
  for (let i = 0; i < k; i++) {
    const at = (i / k) * total;
    while (e < n - 1 && cum[e + 1]! <= at) e++;
    const len = cum[e + 1]! - cum[e]!;
    const t = len > 0 ? (at - cum[e]!) / len : 0;
    const j = (e + 1) % n;
    out[i * 2] = p[e * 2]! + (p[j * 2]! - p[e * 2]!) * t;
    out[i * 2 + 1] = p[e * 2 + 1]! + (p[j * 2 + 1]! - p[e * 2 + 1]!) * t;
  }
  return out;
}

/** Points scaled into their own unit box: tall and wide shapes compare by form. */
function normalized(p: Points): Points {
  const b = bbox(p);
  const w = Math.max(b.x1 - b.x0, 1e-6);
  const h = Math.max(b.y1 - b.y0, 1e-6);
  const out = new Float64Array(p.length);
  for (let i = 0; i < p.length; i += 2) {
    out[i] = (p[i]! - b.x0) / w;
    out[i + 1] = (p[i + 1]! - b.y0) / h;
  }
  return out;
}

function reverse(p: Points): Points {
  const n = p.length / 2;
  const out = new Float64Array(p.length);
  for (let i = 0; i < n; i++) {
    out[i * 2] = p[(n - 1 - i) * 2]!;
    out[i * 2 + 1] = p[(n - 1 - i) * 2 + 1]!;
  }
  return out;
}

/**
 * Two outlines with the same number of points, turned the same way and rotated so each
 * point travels as little as possible (no twisting mid-flight).
 */
export function correspond(a: Points, b: Points): [Points, Points] {
  // A multiple of 4: a rectangle keeps its corners exactly.
  const k = Math.max(96, Math.min(MAX_POINTS, Math.max(a.length, b.length))) & ~3;
  const ra = resample(a, k, normalized(a));
  let rb = resample(b, k, normalized(b));
  if (Math.sign(signedArea(ra)) * Math.sign(signedArea(rb)) < 0) rb = reverse(rb);
  // Match the start point by form, each shape in its own box: the shapes may be far apart
  // and of any size (a thin slice becomes a wide bar).
  const na = normalized(ra);
  const nb = normalized(rb);
  const cost = (shift: number) => {
    let s = 0;
    for (let i = 0; i < k; i++) {
      const j = (i + shift) % k;
      s += (na[i * 2]! - nb[j * 2]!) ** 2 + (na[i * 2 + 1]! - nb[j * 2 + 1]!) ** 2;
    }
    return s;
  };
  const stride = Math.max(1, Math.floor(k / 96));
  let best = 0;
  let bestCost = Infinity;
  for (let s = 0; s < k; s += stride) {
    const c = cost(s);
    if (c < bestCost) [best, bestCost] = [s, c];
  }
  for (let s = best - stride + 1; s < best + stride; s++) {
    const sh = ((s % k) + k) % k;
    const c = cost(sh);
    if (c < bestCost) [best, bestCost] = [sh, c];
  }
  if (best) {
    const out = new Float64Array(rb.length);
    for (let i = 0; i < k; i++) {
      const j = (i + best) % k;
      out[i * 2] = rb[j * 2]!;
      out[i * 2 + 1] = rb[j * 2 + 1]!;
    }
    rb = out;
  }
  return [ra, rb];
}

/** SVG path of the outline between `a` (t = 0) and `b` (t = 1); t may overshoot. */
export function between(a: Points, b: Points, t: number): string {
  let d = '';
  for (let i = 0; i < a.length; i += 2) {
    const x = a[i]! + (b[i]! - a[i]!) * t;
    const y = a[i + 1]! + (b[i + 1]! - a[i + 1]!) * t;
    d += `${i ? 'L' : 'M'}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  }
  return `${d}Z`;
}

export const pathOf = (p: Points) => between(p, p, 0);

// ---- Planning --------------------------------------------------------------------------

/**
 * Drilling down: `source` (the clicked shape) splits into one piece per target, each piece
 * flowing into its target. Going up: `up = true` turns it around — the targets are the
 * shapes of the level being left, gathering into the source.
 */
export function plan(source: MorphShape, targets: readonly MorphShape[], up = false): MorphPair[] {
  if (!targets.length) return [];
  const axis = spreadAxis(targets);
  const ordered = along(targets, axis);
  let pieces = cut(
    source,
    ordered.map((t) => area(t.pts)),
    axis,
  );
  if (source.mark?.type === 'arc') pieces = closestOrder(pieces, ordered);
  const n = ordered.length;
  return ordered.map((t, i) => {
    const [p, q] = correspond(pieces[i]!, t.pts);
    const delay = n > 1 ? i / (n - 1) : 0;
    return up
      ? {
          from: q,
          to: p,
          fromColor: t.color,
          toColor: source.color,
          fromOpacity: t.opacity,
          toOpacity: source.opacity,
          delay: 1 - delay,
        }
      : {
          from: p,
          to: q,
          fromColor: source.color,
          toColor: t.color,
          fromOpacity: source.opacity,
          toOpacity: t.opacity,
          delay,
        };
  });
}

/** Overshooting ease-out: pieces land with a small settle (`s = 0`: none). */
export function settle(t: number, s = 1.2): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

export const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/** CSS colour between two colours (any CSS colour, `var(--token)` included). */
export function mix(a: string, b: string, t: number, supported: boolean): string {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  if (!supported) return t < 0.5 ? a : b;
  return `color-mix(in oklab, ${a} ${Math.round((1 - t) * 100)}%, ${b})`;
}
