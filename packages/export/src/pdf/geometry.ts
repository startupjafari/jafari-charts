/** Affine matrix `[a, b, c, d, e, f]` (SVG/PDF order). */
export type Matrix = readonly [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `m` applied after `n` (`m × n`): the transform of a child (`n`) inside a parent (`m`). */
export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** Parses an SVG `transform` attribute (matrix, translate, scale, rotate, skewX, skewY). */
export function parseTransform(input: string | null): Matrix {
  let out: Matrix = IDENTITY;
  if (!input) return out;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  for (let m = re.exec(input); m; m = re.exec(input)) {
    const v = (m[2] ?? '')
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    const [p0 = 0, p1, p2, p3 = 0, p4 = 0, p5 = 0] = v;
    let t: Matrix = IDENTITY;
    switch (m[1]) {
      case 'matrix':
        t = [p0, p1 ?? 0, p2 ?? 0, p3, p4, p5];
        break;
      case 'translate':
        t = [1, 0, 0, 1, p0, p1 ?? 0];
        break;
      case 'scale':
        t = [p0, 0, 0, p1 ?? p0, 0, 0];
        break;
      case 'rotate': {
        const a = (p0 * Math.PI) / 180;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const r: Matrix = [cos, sin, -sin, cos, 0, 0];
        const cx = p1 ?? 0;
        const cy = p2 ?? 0;
        t = multiply(multiply([1, 0, 0, 1, cx, cy], r), [1, 0, 0, 1, -cx, -cy]);
        break;
      }
      case 'skewX':
        t = [1, 0, Math.tan((p0 * Math.PI) / 180), 1, 0, 0];
        break;
      case 'skewY':
        t = [1, Math.tan((p0 * Math.PI) / 180), 0, 1, 0, 0];
        break;
    }
    out = multiply(out, t);
  }
  return out;
}

/** An absolute path segment: move, line, cubic Bézier or close. */
export type Segment =
  | readonly ['M', number, number]
  | readonly ['L', number, number]
  | readonly ['C', number, number, number, number, number, number]
  | readonly ['Z'];

const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** Splits path data into commands and numbers (arc flags may be written without separators). */
function tokenize(d: string): Array<[string, number[]]> {
  const out: Array<[string, number[]]> = [];
  const num = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i;
  let i = 0;
  let cmd = '';
  let args: number[] = [];
  const flush = () => {
    if (cmd) out.push([cmd, args]);
    args = [];
  };
  while (i < d.length) {
    const ch = d[i] as string;
    if (/[a-z]/i.test(ch) && ch !== 'e' && ch !== 'E') {
      flush();
      cmd = ch;
      i++;
      continue;
    }
    if (/[\s,]/.test(ch)) {
      i++;
      continue;
    }
    const lower = cmd.toLowerCase();
    const k = args.length % (ARGS[lower] || 1);
    if (lower === 'a' && (k === 3 || k === 4) && (ch === '0' || ch === '1')) {
      args.push(ch === '1' ? 1 : 0);
      i++;
      continue;
    }
    const m = num.exec(d.slice(i));
    if (!m) {
      i++; // skip an unexpected character instead of looping forever
      continue;
    }
    args.push(Number(m[0]));
    i += m[0].length;
  }
  flush();
  return out;
}

/** Cubic segments of an elliptical arc (SVG implementation notes, F.6.5–F.6.6). */
function arcToCubics(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  angle: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
): Segment[] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [['L', x2, y2]];
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy;
  const y1p = -sin * dx + cos * dy;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (largeArc === sweep) coef = -coef;
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let delta = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  else if (sweep && delta < 0) delta += 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / parts;
  const k = (4 / 3) * Math.tan(step / 4);
  const point = (t: number) => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    return [cx + rx * ct * cos - ry * st * sin, cy + rx * ct * sin + ry * st * cos] as const;
  };
  const deriv = (t: number) => {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    return [-rx * st * cos - ry * ct * sin, -rx * st * sin + ry * ct * cos] as const;
  };
  const out: Segment[] = [];
  let t = theta1;
  for (let i = 0; i < parts; i++) {
    const t2 = t + step;
    const [px, py] = point(t);
    const [qx, qy] = i === parts - 1 ? [x2, y2] : point(t2);
    const [dx1, dy1] = deriv(t);
    const [dx2, dy2] = deriv(t2);
    out.push(['C', px + k * dx1, py + k * dy1, qx - k * dx2, qy - k * dy2, qx, qy]);
    t = t2;
  }
  return out;
}

/**
 * Parses SVG path data into absolute move/line/cubic/close segments: relative commands,
 * H/V, smooth and quadratic curves and arcs are converted.
 */
export function parsePath(d: string): Segment[] {
  const out: Segment[] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  // Last control point of a cubic (for S) or quadratic (for T), absolute.
  let lastC: [number, number] | null = null;
  let lastQ: [number, number] | null = null;
  for (const [cmd, args] of tokenize(d)) {
    const rel = cmd === cmd.toLowerCase();
    const c = cmd.toLowerCase();
    const n = ARGS[c] ?? 0;
    if (c === 'z') {
      out.push(['Z']);
      x = sx;
      y = sy;
      lastC = lastQ = null;
      continue;
    }
    for (let i = 0; n > 0 && i + n <= args.length; i += n) {
      const a = args.slice(i, i + n) as number[];
      const ox = rel ? x : 0;
      const oy = rel ? y : 0;
      let nextC: [number, number] | null = null;
      let nextQ: [number, number] | null = null;
      switch (c) {
        case 'm': {
          x = ox + (a[0] ?? 0);
          y = oy + (a[1] ?? 0);
          // Extra pairs after a move are line-tos.
          if (i === 0) {
            out.push(['M', x, y]);
            sx = x;
            sy = y;
          } else out.push(['L', x, y]);
          break;
        }
        case 'l':
          x = ox + (a[0] ?? 0);
          y = oy + (a[1] ?? 0);
          out.push(['L', x, y]);
          break;
        case 'h':
          x = ox + (a[0] ?? 0);
          out.push(['L', x, y]);
          break;
        case 'v':
          y = oy + (a[0] ?? 0);
          out.push(['L', x, y]);
          break;
        case 'c': {
          const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, ex = 0, ey = 0] = a;
          out.push(['C', ox + x1, oy + y1, ox + x2, oy + y2, ox + ex, oy + ey]);
          nextC = [ox + x2, oy + y2];
          x = ox + ex;
          y = oy + ey;
          break;
        }
        case 's': {
          const [x2 = 0, y2 = 0, ex = 0, ey = 0] = a;
          const [x1, y1] = lastC ? [2 * x - lastC[0], 2 * y - lastC[1]] : [x, y];
          out.push(['C', x1, y1, ox + x2, oy + y2, ox + ex, oy + ey]);
          nextC = [ox + x2, oy + y2];
          x = ox + ex;
          y = oy + ey;
          break;
        }
        case 'q':
        case 't': {
          let qx: number;
          let qy: number;
          let ex: number;
          let ey: number;
          if (c === 'q') {
            qx = ox + (a[0] ?? 0);
            qy = oy + (a[1] ?? 0);
            ex = ox + (a[2] ?? 0);
            ey = oy + (a[3] ?? 0);
          } else {
            [qx, qy] = lastQ ? [2 * x - lastQ[0], 2 * y - lastQ[1]] : [x, y];
            ex = ox + (a[0] ?? 0);
            ey = oy + (a[1] ?? 0);
          }
          out.push([
            'C',
            x + (2 / 3) * (qx - x),
            y + (2 / 3) * (qy - y),
            ex + (2 / 3) * (qx - ex),
            ey + (2 / 3) * (qy - ey),
            ex,
            ey,
          ]);
          nextQ = [qx, qy];
          x = ex;
          y = ey;
          break;
        }
        case 'a': {
          const [rx = 0, ry = 0, rot = 0, large = 0, sweep = 0, ex = 0, ey = 0] = a;
          out.push(...arcToCubics(x, y, rx, ry, rot, large, sweep, ox + ex, oy + ey));
          x = ox + ex;
          y = oy + ey;
          break;
        }
      }
      lastC = nextC;
      lastQ = nextQ;
    }
  }
  return out;
}

/** Cubic segments of an ellipse (four quarter arcs). */
export function ellipseSegments(cx: number, cy: number, rx: number, ry: number): Segment[] {
  const k = 0.5522847498;
  return [
    ['M', cx + rx, cy],
    ['C', cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry],
    ['C', cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy],
    ['C', cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry],
    ['C', cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy],
    ['Z'],
  ];
}

/** Segments of a rectangle, with rounded corners when `rx`/`ry` are set. */
export function rectSegments(
  x: number,
  y: number,
  w: number,
  h: number,
  rxIn: number,
  ryIn: number,
): Segment[] {
  const rx = Math.min(Math.max(0, rxIn), w / 2);
  const ry = Math.min(Math.max(0, ryIn), h / 2);
  if (rx === 0 || ry === 0)
    return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const k = 0.5522847498;
  return [
    ['M', x + rx, y],
    ['L', x + w - rx, y],
    ['C', x + w - rx + rx * k, y, x + w, y + ry - ry * k, x + w, y + ry],
    ['L', x + w, y + h - ry],
    ['C', x + w, y + h - ry + ry * k, x + w - rx + rx * k, y + h, x + w - rx, y + h],
    ['L', x + rx, y + h],
    ['C', x + rx - rx * k, y + h, x, y + h - ry + ry * k, x, y + h - ry],
    ['L', x, y + ry],
    ['C', x, y + ry - ry * k, x + rx - rx * k, y, x + rx, y],
    ['Z'],
  ];
}
