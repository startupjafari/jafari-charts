// ---------------------------------------------------------------------------------------------
// Force-directed layout: velocity Verlet with link springs, many-body repulsion (exact for
// small graphs, Barnes–Hut quadtree above `BARNES_HUT_MIN` nodes), a weak pull to the centre
// and collision. Deterministic: phyllotaxis start, seeded jitter, a fixed iteration budget.
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface ForceLink {
  source: number;
  target: number;
  /** Spring strength multiplier (default 1). */
  weight?: number;
}

/** @internal */
export interface ForceOptions {
  /** Simulation steps (default 300). The work is bounded by it whatever the graph. */
  iterations?: number;
  /** Seed of the start rotation and jitter: equal seeds give equal layouts (default 1). */
  seed?: number;
  /** Rest length of the links, layout units (default 30). */
  linkDistance?: number;
  /** Repulsion between nodes (default 30; larger spreads the graph). */
  charge?: number;
  /** Pull of every node towards the origin (default 0.05: keeps components together). */
  gravity?: number;
  /** Node radii for collision, layout units (none: no collision). */
  radii?: ArrayLike<number>;
  /** Barnes–Hut accuracy (default 0.9; smaller is more exact and slower). */
  theta?: number;
  /** Start positions (NaN = placed automatically). */
  x?: ArrayLike<number>;
  y?: ArrayLike<number>;
  /** Pinned positions (NaN = free). */
  fx?: ArrayLike<number>;
  fy?: ArrayLike<number>;
  /** Start temperature, 0–1 (default 1; a small value settles an existing layout). */
  alpha?: number;
}

/** @internal */
export interface ForceResult {
  x: Float64Array;
  y: Float64Array;
}

/** Node count from which the many-body force uses the Barnes–Hut approximation. @internal */
export const BARNES_HUT_MIN = 256;

/** Small deterministic PRNG (mulberry32). @internal */
export function seededRandom(seed: number): () => number {
  let a = (Math.floor(seed) | 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Quad {
  x0: number;
  y0: number;
  size: number;
  /** Total charge and its centre. */
  mass: number;
  cx: number;
  cy: number;
  /** Point indices of a leaf; null for an internal quad. */
  points: number[] | null;
  kids: Quad[];
}

function buildQuad(
  idx: number[],
  xs: Float64Array,
  ys: Float64Array,
  x0: number,
  y0: number,
  size: number,
  depth: number,
): Quad {
  let mass = 0;
  let cx = 0;
  let cy = 0;
  for (const i of idx) {
    mass += 1;
    cx += xs[i] as number;
    cy += ys[i] as number;
  }
  const q: Quad = {
    x0,
    y0,
    size,
    mass,
    cx: mass ? cx / mass : 0,
    cy: mass ? cy / mass : 0,
    points: null,
    kids: [],
  };
  if (idx.length <= 1 || depth > 24 || size < 1e-9) {
    q.points = idx;
    return q;
  }
  const h = size / 2;
  const parts: number[][] = [[], [], [], []];
  for (const i of idx) {
    const k = ((xs[i] as number) >= x0 + h ? 1 : 0) + ((ys[i] as number) >= y0 + h ? 2 : 0);
    (parts[k] as number[]).push(i);
  }
  parts.forEach((p, k) => {
    if (p.length)
      q.kids.push(buildQuad(p, xs, ys, x0 + (k & 1 ? h : 0), y0 + (k & 2 ? h : 0), h, depth + 1));
  });
  return q;
}

/**
 * Lays out a graph with forces. Positions are in layout units around the origin; callers
 * fit them to the screen. The same input always gives the same output.
 *
 * @internal
 */
export function forceLayout(
  count: number,
  links: readonly ForceLink[],
  options: ForceOptions = {},
): ForceResult {
  const n = Math.max(0, Math.floor(count));
  const iterations = Math.max(0, Math.round(options.iterations ?? 300));
  const distance = options.linkDistance ?? 30;
  const charge = -(options.charge ?? 30);
  const gravity = options.gravity ?? 0.05;
  const theta2 = (options.theta ?? 0.9) ** 2;
  const random = seededRandom(options.seed ?? 1);
  const jiggle = () => (random() - 0.5) * 1e-6;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const vx = new Float64Array(n);
  const vy = new Float64Array(n);
  const fx = options.fx;
  const fy = options.fy;
  const pinned = (i: number) =>
    !!fx && !!fy && Number.isFinite(fx[i] as number) && Number.isFinite(fy[i] as number);

  // Phyllotaxis start (even density, no randomness), rotated by the seed.
  const turn = random() * Math.PI * 2;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const sx = options.x?.[i];
    const sy = options.y?.[i];
    if (pinned(i)) {
      x[i] = fx?.[i] as number;
      y[i] = fy?.[i] as number;
    } else if (sx !== undefined && sy !== undefined && Number.isFinite(sx) && Number.isFinite(sy)) {
      x[i] = sx;
      y[i] = sy;
    } else {
      const radius = 10 * Math.sqrt(0.5 + i);
      const angle = turn + i * golden;
      x[i] = radius * Math.cos(angle);
      y[i] = radius * Math.sin(angle);
    }
  }

  // Link springs: strength 1 / min(degree), bias towards moving the lighter end.
  const valid = links.filter(
    (l) =>
      l.source !== l.target &&
      l.source >= 0 &&
      l.target >= 0 &&
      l.source < n &&
      l.target < n &&
      Number.isInteger(l.source) &&
      Number.isInteger(l.target),
  );
  const degree = new Float64Array(n);
  for (const l of valid) {
    degree[l.source] = (degree[l.source] as number) + 1;
    degree[l.target] = (degree[l.target] as number) + 1;
  }
  const strength = valid.map(
    (l) =>
      (l.weight ?? 1) /
      Math.max(1, Math.min(degree[l.source] as number, degree[l.target] as number)),
  );
  const bias = valid.map((l) => {
    const s = degree[l.source] as number;
    return s / (s + (degree[l.target] as number));
  });

  const radii = options.radii;
  let maxRadius = 0;
  if (radii) for (let i = 0; i < n; i++) maxRadius = Math.max(maxRadius, (radii[i] as number) || 0);

  let alpha = Math.min(1, Math.max(0, options.alpha ?? 1));
  const alphaMin = 0.001;
  const decay = iterations > 0 ? 1 - alphaMin ** (1 / iterations) : 1;
  const all = Array.from({ length: n }, (_, i) => i);

  for (let it = 0; it < iterations; it++) {
    alpha += (0 - alpha) * decay;

    // Springs.
    valid.forEach((l, k) => {
      const s = l.source;
      const t = l.target;
      let dx =
        (x[t] as number) + (vx[t] as number) - (x[s] as number) - (vx[s] as number) || jiggle();
      let dy =
        (y[t] as number) + (vy[t] as number) - (y[s] as number) - (vy[s] as number) || jiggle();
      let len = Math.sqrt(dx * dx + dy * dy);
      len = ((len - distance) / len) * alpha * (strength[k] as number);
      dx *= len;
      dy *= len;
      const b = bias[k] as number;
      vx[t] = (vx[t] as number) - dx * b;
      vy[t] = (vy[t] as number) - dy * b;
      vx[s] = (vx[s] as number) + dx * (1 - b);
      vy[s] = (vy[s] as number) + dy * (1 - b);
    });

    // Repulsion.
    if (n < BARNES_HUT_MIN) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let dx = (x[j] as number) - (x[i] as number) || jiggle();
          let dy = (y[j] as number) - (y[i] as number) || jiggle();
          let l = dx * dx + dy * dy;
          if (l < 1) l = Math.sqrt(l);
          const f = (charge * alpha) / l;
          dx *= f;
          dy *= f;
          vx[i] = (vx[i] as number) + dx;
          vy[i] = (vy[i] as number) + dy;
          vx[j] = (vx[j] as number) - dx;
          vy[j] = (vy[j] as number) - dy;
        }
      }
    } else if (n > 0) {
      let x0 = Number.POSITIVE_INFINITY;
      let y0 = Number.POSITIVE_INFINITY;
      let x1 = Number.NEGATIVE_INFINITY;
      let y1 = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < n; i++) {
        x0 = Math.min(x0, x[i] as number);
        y0 = Math.min(y0, y[i] as number);
        x1 = Math.max(x1, x[i] as number);
        y1 = Math.max(y1, y[i] as number);
      }
      const root = buildQuad(all, x, y, x0, y0, Math.max(x1 - x0, y1 - y0) + 1e-6, 0);
      const stack: Quad[] = [];
      for (let i = 0; i < n; i++) {
        const xi = x[i] as number;
        const yi = y[i] as number;
        let ax = 0;
        let ay = 0;
        stack.push(root);
        while (stack.length) {
          const q = stack.pop() as Quad;
          let dx = q.cx - xi;
          let dy = q.cy - yi;
          let l = dx * dx + dy * dy;
          if (q.points) {
            for (const j of q.points) {
              if (j === i) continue;
              dx = (x[j] as number) - xi || jiggle();
              dy = (y[j] as number) - yi || jiggle();
              l = dx * dx + dy * dy;
              if (l < 1) l = Math.sqrt(l);
              ax += (dx * charge) / l;
              ay += (dy * charge) / l;
            }
            continue;
          }
          // Far enough: the quad acts as one body at its centre of charge.
          if ((q.size * q.size) / theta2 < l) {
            if (l < 1) l = Math.sqrt(l);
            ax += (dx * charge * q.mass) / l;
            ay += (dy * charge * q.mass) / l;
            continue;
          }
          for (const k of q.kids) stack.push(k);
        }
        vx[i] = (vx[i] as number) + ax * alpha;
        vy[i] = (vy[i] as number) + ay * alpha;
      }
    }

    // Gravity towards the origin.
    if (gravity > 0)
      for (let i = 0; i < n; i++) {
        vx[i] = (vx[i] as number) - (x[i] as number) * gravity * alpha;
        vy[i] = (vy[i] as number) - (y[i] as number) * gravity * alpha;
      }

    // Collision on a uniform grid (cells as large as the biggest node).
    if (radii && maxRadius > 0) {
      const cell = maxRadius * 2;
      const grid = new Map<number, number[]>();
      const cellKey = (gx: number, gy: number) => gx * 1048576 + gy;
      for (let i = 0; i < n; i++) {
        const k = cellKey(Math.floor((x[i] as number) / cell), Math.floor((y[i] as number) / cell));
        const list = grid.get(k);
        if (list) list.push(i);
        else grid.set(k, [i]);
      }
      for (let i = 0; i < n; i++) {
        const gx = Math.floor((x[i] as number) / cell);
        const gy = Math.floor((y[i] as number) / cell);
        const ri = (radii[i] as number) || 0;
        for (let ox = -1; ox <= 1; ox++)
          for (let oy = -1; oy <= 1; oy++) {
            for (const j of grid.get(cellKey(gx + ox, gy + oy)) ?? []) {
              if (j <= i) continue;
              const rr = ri + ((radii[j] as number) || 0);
              let dx = (x[i] as number) + (vx[i] as number) - (x[j] as number) - (vx[j] as number);
              let dy = (y[i] as number) + (vy[i] as number) - (y[j] as number) - (vy[j] as number);
              let l = dx * dx + dy * dy;
              if (l >= rr * rr) continue;
              if (dx === 0) dx = jiggle();
              if (dy === 0) dy = jiggle();
              l = Math.sqrt(dx * dx + dy * dy);
              const push = ((rr - l) / l) * 0.7;
              dx *= push;
              dy *= push;
              // The smaller node moves more (shares by area).
              const rj = (radii[j] as number) || 0;
              const wi = ri * ri + rj * rj > 0 ? (rj * rj) / (ri * ri + rj * rj) : 0.5;
              vx[i] = (vx[i] as number) + dx * wi;
              vy[i] = (vy[i] as number) + dy * wi;
              vx[j] = (vx[j] as number) - dx * (1 - wi);
              vy[j] = (vy[j] as number) - dy * (1 - wi);
            }
          }
      }
    }

    // Integrate (velocity decay 0.4, as in d3-force); pinned nodes stay put.
    for (let i = 0; i < n; i++) {
      if (pinned(i)) {
        x[i] = fx?.[i] as number;
        y[i] = fy?.[i] as number;
        vx[i] = 0;
        vy[i] = 0;
        continue;
      }
      vx[i] = (vx[i] as number) * 0.6;
      vy[i] = (vy[i] as number) * 0.6;
      x[i] = (x[i] as number) + (vx[i] as number);
      y[i] = (y[i] as number) + (vy[i] as number);
    }
  }
  return { x, y };
}
