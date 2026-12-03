import type { PathSink } from '@startupjafari/charts-core';

const TAU = Math.PI * 2;

/**
 * A `PathSink` that flattens what the core geometry writes (lines, cubic Béziers, arcs)
 * into polylines, so the GPU renderer draws exactly the shapes of the SVG and Canvas
 * renderers. Points go into one growable array; `starts`/`closed` describe the subpaths.
 * Canvas path semantics: `arc` connects from the current point, `closePath` makes the
 * next segment start at the subpath's first point.
 */
export class FlattenSink implements PathSink {
  /** x, y pairs of every subpath, back to back. */
  points = new Float64Array(256);
  /** Number of points written. */
  length = 0;
  /** Index (in points) where each subpath starts. */
  readonly starts: number[] = [];
  /** Whether each subpath was closed. */
  readonly closed: boolean[] = [];
  /** Maximum distance between the curve and its polyline, CSS px. */
  tolerance = 0.25;
  private open = false;
  private sx = 0;
  private sy = 0;
  private cx = 0;
  private cy = 0;
  private hasPoint = false;

  reset(tolerance: number): void {
    this.length = 0;
    this.starts.length = 0;
    this.closed.length = 0;
    this.tolerance = tolerance;
    this.open = false;
    this.hasPoint = false;
  }

  /** Number of subpaths. */
  get count(): number {
    return this.starts.length;
  }

  /** First point index and point count of subpath `i`. */
  range(i: number): [number, number] {
    const start = this.starts[i] as number;
    const end = i + 1 < this.starts.length ? (this.starts[i + 1] as number) : this.length;
    return [start, end - start];
  }

  private push(x: number, y: number): void {
    if (this.length * 2 + 2 > this.points.length) {
      const next = new Float64Array(this.points.length * 2);
      next.set(this.points);
      this.points = next;
    }
    this.points[this.length * 2] = x;
    this.points[this.length * 2 + 1] = y;
    this.length++;
    this.cx = x;
    this.cy = y;
  }

  private begin(x: number, y: number): void {
    this.starts.push(this.length);
    this.closed.push(false);
    this.open = true;
    this.sx = x;
    this.sy = y;
    this.hasPoint = true;
    this.push(x, y);
  }

  /** Starts a subpath at the current point when the last one was closed. */
  private ensureOpen(): void {
    if (!this.open) this.begin(this.hasPoint ? this.cx : 0, this.hasPoint ? this.cy : 0);
  }

  moveTo(x: number, y: number): void {
    this.begin(x, y);
  }

  lineTo(x: number, y: number): void {
    if (!this.hasPoint) {
      this.begin(x, y);
      return;
    }
    this.ensureOpen();
    this.push(x, y);
  }

  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    if (!this.hasPoint) this.begin(c1x, c1y);
    this.ensureOpen();
    const x0 = this.cx;
    const y0 = this.cy;
    // Subdivisions from the largest second difference (flatness bound of a cubic).
    const ddx = Math.max(Math.abs(x0 - 2 * c1x + c2x), Math.abs(c1x - 2 * c2x + x));
    const ddy = Math.max(Math.abs(y0 - 2 * c1y + c2y), Math.abs(c1y - 2 * c2y + y));
    const dd = Math.hypot(ddx, ddy);
    const n = Math.min(64, Math.max(1, Math.ceil(Math.sqrt((0.75 * dd) / this.tolerance))));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      this.push(a * x0 + b * c1x + c * c2x + d * x, a * y0 + b * c1y + c * c2y + d * y);
    }
  }

  arc(x: number, y: number, r: number, start: number, end: number, ccw = false): void {
    let sweep = end - start;
    if (!ccw) {
      if (sweep >= TAU) sweep = TAU;
      else if (sweep < 0) sweep = (sweep % TAU) + TAU;
    } else if (sweep <= -TAU) sweep = -TAU;
    else if (sweep > 0) sweep = (sweep % TAU) - TAU;
    const x0 = x + r * Math.cos(start);
    const y0 = y + r * Math.sin(start);
    if (!this.hasPoint) this.begin(x0, y0);
    else this.lineTo(x0, y0);
    if (r <= 0 || sweep === 0) return;
    const step = r > this.tolerance ? 2 * Math.acos(1 - this.tolerance / r) : Math.PI / 2;
    const n = Math.min(256, Math.max(2, Math.ceil(Math.abs(sweep) / step)));
    for (let i = 1; i <= n; i++) {
      const a = start + (sweep * i) / n;
      this.push(x + r * Math.cos(a), y + r * Math.sin(a));
    }
  }

  closePath(): void {
    if (!this.open) return;
    this.closed[this.closed.length - 1] = true;
    this.open = false;
    this.cx = this.sx;
    this.cy = this.sy;
  }
}
