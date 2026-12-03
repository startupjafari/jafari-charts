import { drawSymbol, type SymbolShape } from '@startupjafari/charts-core';
import { FlattenSink } from './path';

/**
 * A growable Float32Array. One arena per vertex stream is filled every frame and
 * uploaded to a GPU buffer that is reused (and only grown) across frames.
 */
export class Arena {
  data: Float32Array;
  length = 0;

  constructor(capacity = 1024) {
    this.data = new Float32Array(capacity);
  }

  reset(): void {
    this.length = 0;
  }

  /** Makes room for `n` more floats. */
  reserve(n: number): void {
    const need = this.length + n;
    if (need <= this.data.length) return;
    let size = this.data.length * 2;
    while (size < need) size *= 2;
    const next = new Float32Array(size);
    next.set(this.data.subarray(0, this.length));
    this.data = next;
  }
}

/** Axis-aligned bounds of what a draw command covers, CSS px. */
export class Bounds {
  x0 = Infinity;
  y0 = Infinity;
  x1 = -Infinity;
  y1 = -Infinity;

  add(x: number, y: number, pad = 0): void {
    if (x - pad < this.x0) this.x0 = x - pad;
    if (y - pad < this.y0) this.y0 = y - pad;
    if (x + pad > this.x1) this.x1 = x + pad;
    if (y + pad > this.y1) this.y1 = y + pad;
  }

  get empty(): boolean {
    return !(this.x1 >= this.x0 && this.y1 >= this.y0);
  }
}

/**
 * Writes the subpaths of `sink` as triangle fans (x, y per vertex) for the stencil fill:
 * with nonzero winding counted in the stencil buffer, a fan from any vertex fills any
 * polygon (concave, self-intersecting, with holes) exactly like canvas `fill()`.
 * Returns the number of vertices written.
 */
export function writeFans(sink: FlattenSink, out: Arena, bounds: Bounds): number {
  const p = sink.points;
  let written = 0;
  for (let s = 0; s < sink.count; s++) {
    const [start, n] = sink.range(s);
    if (n < 3) continue;
    out.reserve((n - 2) * 6);
    const d = out.data;
    let o = out.length;
    const ax = p[start * 2] as number;
    const ay = p[start * 2 + 1] as number;
    bounds.add(ax, ay);
    for (let i = start + 1; i < start + n - 1; i++) {
      const bx = p[i * 2] as number;
      const by = p[i * 2 + 1] as number;
      const cx = p[i * 2 + 2] as number;
      const cy = p[i * 2 + 3] as number;
      d[o++] = ax;
      d[o++] = ay;
      d[o++] = bx;
      d[o++] = by;
      d[o++] = cx;
      d[o++] = cy;
      bounds.add(bx, by);
    }
    bounds.add(p[(start + n - 1) * 2] as number, p[(start + n - 1) * 2 + 1] as number);
    written += (n - 2) * 3;
    out.length = o;
  }
  return written;
}

/** Parses an SVG dash array like canvas `setLineDash` (odd lists repeat; invalid → solid). */
export function parseDash(dash: string | undefined): number[] | null {
  if (!dash) return null;
  const parts = dash
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
  if (!parts.length || parts.some((v) => !Number.isFinite(v) || v < 0)) return null;
  if (parts.reduce((a, b) => a + b, 0) <= 0) return null;
  return parts.length % 2 ? [...parts, ...parts] : parts;
}

/**
 * Writes the subpaths of `sink` as stroke segments (x0, y0, x1, y1 per instance). Each
 * segment is drawn as a capsule — a quad with round ends — so joins and caps are round,
 * as the canvas renderer strokes (`lineJoin`/`lineCap = 'round'`). Dashes restart on each
 * subpath, as in canvas. Returns the number of segments written.
 */
export function writeSegments(
  sink: FlattenSink,
  out: Arena,
  bounds: Bounds,
  half: number,
  dash: number[] | null,
): number {
  const p = sink.points;
  const before = out.length;
  const emit = (x0: number, y0: number, x1: number, y1: number) => {
    out.reserve(4);
    const d = out.data;
    const o = out.length;
    d[o] = x0;
    d[o + 1] = y0;
    d[o + 2] = x1;
    d[o + 3] = y1;
    out.length = o + 4;
    bounds.add(x0, y0, half);
    bounds.add(x1, y1, half);
  };
  for (let s = 0; s < sink.count; s++) {
    const [start, n] = sink.range(s);
    if (n < 2 && !sink.closed[s]) continue;
    const closed = sink.closed[s] === true;
    const segs = closed ? n : n - 1;
    // Dash state: index into the pattern and distance left in the current entry.
    let di = 0;
    let left = dash ? (dash[0] as number) : 0;
    for (let k = 0; k < segs; k++) {
      const i = start + k;
      const j = k + 1 < n ? i + 1 : start;
      const x0 = p[i * 2] as number;
      const y0 = p[i * 2 + 1] as number;
      const x1 = p[j * 2] as number;
      const y1 = p[j * 2 + 1] as number;
      if (!dash) {
        emit(x0, y0, x1, y1);
        continue;
      }
      const len = Math.hypot(x1 - x0, y1 - y0);
      let t = 0;
      while (t < len) {
        const step = Math.min(left, len - t);
        if (di % 2 === 0) {
          const a = t / len;
          const b = (t + step) / len;
          emit(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
        }
        t += step;
        left -= step;
        if (left <= 1e-9) {
          di = (di + 1) % dash.length;
          left = dash[di] as number;
        }
      }
    }
  }
  return (out.length - before) / 4;
}

/** Segments per half circle of the capsule ends. */
export const CAP_SEGMENTS = 8;

/**
 * Capsule template: (t, along, across) per vertex. A vertex lands at
 * `mix(p0, p1, t) + (tangent * along + normal * across) * halfWidth`.
 */
export function capsuleTemplate(): Float32Array {
  const v: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => v.push(...a, ...b, ...c);
  // Body.
  tri([0, 0, -1], [1, 0, -1], [1, 0, 1]);
  tri([0, 0, -1], [1, 0, 1], [0, 0, 1]);
  // Round ends: fans around each end point.
  for (const end of [0, 1]) {
    const from = end === 0 ? Math.PI / 2 : -Math.PI / 2;
    for (let i = 0; i < CAP_SEGMENTS; i++) {
      const a0 = from + (Math.PI * i) / CAP_SEGMENTS;
      const a1 = from + (Math.PI * (i + 1)) / CAP_SEGMENTS;
      tri([end, 0, 0], [end, Math.cos(a0), Math.sin(a0)], [end, Math.cos(a1), Math.sin(a1)]);
    }
  }
  return Float32Array.from(v);
}

const templates = new Map<string, Float32Array>();
const templateSink = new FlattenSink();

/**
 * Triangle fan of a symbol of size 1 centred on the origin (x, y per vertex), flattened
 * fine enough for symbols up to `maxSize` px. Instanced per point: position = centre +
 * vertex × size. Cached per shape and detail level.
 */
export function symbolTemplate(
  shape: SymbolShape,
  maxSize: number,
  tolerance: number,
): Float32Array {
  // Detail level: powers of two of the largest size, so templates are reused.
  const level = Math.max(8, 2 ** Math.ceil(Math.log2(Math.max(1, maxSize / tolerance))));
  const key = `${shape}:${shape === 'circle' ? level : 0}`;
  const hit = templates.get(key);
  if (hit) return hit;
  const size = level * tolerance;
  templateSink.reset(tolerance);
  drawSymbol(templateSink, shape, 0, 0, size);
  const arena = new Arena();
  writeFans(templateSink, arena, new Bounds());
  const out = arena.data.slice(0, arena.length);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) / size;
  templates.set(key, out);
  return out;
}
