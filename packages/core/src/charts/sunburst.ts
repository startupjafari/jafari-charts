import { hierarchy, type HierarchyInput, type TreemapNode } from '../algorithms/treemap';
import { onFillColor } from '../color/color';
import { estimateTextWidth, truncateText } from '../formatting/text';
import { polarToCartesian } from '../geometry/shapes';
import { computePolarFrame, pointAngle, TAU } from '../layout/polar';
import type { ArcMark, Mark, TextMark } from '../scene/marks';
import type { Rect } from '../types';
import { childKeys, type TreemapBranch } from './treemap';

// ---------------------------------------------------------------------------------------------
// Sunburst chart model: a partition layout on rings (angles ∝ values, one ring per level)
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface SunburstSpec<N extends HierarchyInput = HierarchyInput> {
  width: number;
  height: number;
  /** Root of the hierarchy; its children form the first ring (legend, colours). */
  data: N;
  /** Colour per top-level category, by position in `data.children`. */
  colors: readonly string[];
  /** Keys of hidden top-level categories. */
  hidden?: ReadonlySet<string>;
  /** Key of the node in the centre (zoom). Unknown keys and leaves fall back to the root. */
  focus?: string | null;
  /** Centre hole as a share of the radius (0–0.9, default 0.3). */
  hole?: number;
  /** Rings drawn below the centre (default: every level). */
  depth?: number;
  /** Constant-width gap between neighbouring arcs and rings, px (default 1.5). */
  gap?: number;
  cornerRadius?: number;
  /** Names on arcs that fit (default true). */
  labels?: boolean;
  /** Space reserved above the rings (a breadcrumb), px. */
  top?: number;
  /** Space around the rings, px (default 6). */
  padding?: number;
  fontSize?: number;
}

/** @internal */
export interface SunburstArc<N extends HierarchyInput = HierarchyInput> {
  /** Stable identity: names from the root joined by `/` (siblings de-duplicated). */
  key: string;
  name: string;
  /** Names from the top-level category down to this node. */
  path: string[];
  node: TreemapNode<N>;
  value: number;
  /** Depth in the full hierarchy (1 = top-level category). */
  depth: number;
  /** Ring, counted from the centre (1 = innermost drawn ring). */
  ring: number;
  /** Top-level category index (the series). */
  branch: number;
  /** Arc index of the parent, or -1 on the first ring. */
  parent: number;
  children: number[];
  /** True when the node has children with values (it can become the centre). */
  expandable: boolean;
  color: string;
  /** Fill opacity (outer rings are lighter). */
  opacity: number;
  startAngle: number;
  endAngle: number;
  innerRadius: number;
  outerRadius: number;
}

/** @internal */
export interface SunburstModel<N extends HierarchyInput = HierarchyInput> {
  /** Arcs depth-first, largest first among siblings (the reading order). */
  arcs: SunburstArc<N>[];
  branches: TreemapBranch[];
  /** The node in the centre (empty path = the whole tree). */
  focus: { key: string | null; path: string[]; name: string; value: number };
  /** Visible total of the whole tree; shares are relative to it. */
  total: number;
  cx: number;
  cy: number;
  radius: number;
  /** Radius of the centre hole, px. */
  hole: number;
  plot: Rect;
  marks: Mark[];
  labels: TextMark[];
  /** Arc under the point, `CENTER` (-2) inside the hole, or -1. */
  hitTest(x: number, y: number): number;
  /** The arc and its ancestors (the path from the centre), drawn above a dimmed scene. */
  activeMarks(index: number): Mark[];
  anchor(index: number): { x: number; y: number };
  /**
   * Keyboard neighbour: `next` / `prev` along the ring (clockwise), `parent` towards the
   * centre, `child` to the largest child. Returns the index itself at an edge.
   */
  neighbor(index: number, direction: 'next' | 'prev' | 'parent' | 'child'): number;
}

/** Hit-test result for the centre hole of a sunburst. @internal */
export const SUNBURST_CENTER = -2;

interface Part<N extends HierarchyInput> {
  node: TreemapNode<N>;
  key: string;
  branch: number;
  kids: Part<N>[];
}

const SEP = '/';

/** @internal */
export function buildSunburstModel<N extends HierarchyInput>(
  spec: SunburstSpec<N>,
): SunburstModel<N> {
  const fs = spec.fontSize ?? 11;
  const gap = Math.max(0, spec.gap ?? 1.5);
  const corner = spec.cornerRadius ?? 2;
  const hidden = spec.hidden ?? new Set<string>();
  const top = Math.max(0, spec.top ?? 0);
  const plot: Rect = {
    x: 0,
    y: top,
    width: Math.max(0, spec.width),
    height: Math.max(0, spec.height - top),
  };

  // ---- 1. Hierarchy, branches and the visible tree ------------------------------------------
  const root = hierarchy(spec.data);
  const branchKeys = childKeys('', root.children);
  const branches: TreemapBranch[] = root.children.map((c, i) => ({
    key: branchKeys[i] as string,
    name: c.data.name,
    index: i,
    value: c.value,
    color: spec.colors[i] ?? spec.colors[i % Math.max(1, spec.colors.length)] ?? 'currentColor',
    hidden: hidden.has(branchKeys[i] as string),
  }));
  let total = 0;
  for (const b of branches) if (!b.hidden) total += b.value;

  const build = (node: TreemapNode<N>, key: string, branch: number): Part<N> | null => {
    if (!(node.value > 0)) return null;
    const keys = node.depth === 0 ? branchKeys : childKeys(key, node.children);
    const kids: Part<N>[] = [];
    node.children.forEach((c, i) => {
      if (node.depth === 0 && branches[i]?.hidden) return;
      const k = build(c, keys[i] as string, node.depth === 0 ? i : branch);
      if (k) kids.push(k);
    });
    kids.sort((a, b) => b.node.value - a.node.value || a.node.index - b.node.index);
    return { node, key, branch, kids };
  };
  const full = build(root, '', -1);
  const valueOf = (p: Part<N>) =>
    p.node.depth === 0 ? p.kids.reduce((s, k) => s + k.node.value, 0) : p.node.value;

  let center = full;
  if (full && spec.focus) {
    const find = (p: Part<N>): Part<N> | null => {
      if (p.key === spec.focus) return p;
      for (const k of p.kids)
        if (spec.focus === k.key || spec.focus?.startsWith(k.key + SEP)) return find(k);
      return null;
    };
    const f = find(full);
    if (f && f.kids.length) center = f;
  }

  // ---- 2. Rings --------------------------------------------------------------------------------
  const height = (p: Part<N>): number => p.kids.reduce((h, k) => Math.max(h, 1 + height(k)), 0);
  const levels = center ? Math.max(0, Math.min(spec.depth ?? Infinity, height(center))) : 0;
  const frame = computePolarFrame(plot.width, plot.height, { padding: spec.padding ?? 6 });
  const cx = plot.x + frame.cx;
  const cy = plot.y + frame.cy;
  const radius = frame.radius;
  const holeRatio = Math.min(0.9, Math.max(0, spec.hole ?? 0.3));
  const hole = radius * holeRatio;
  const ring = levels > 0 ? (radius - hole) / levels : 0;
  const baseDepth = center ? center.node.depth : 0;
  const opacityOf = (r: number) => Math.max(0.4, 1 - 0.16 * (r - 1));

  const names = (node: TreemapNode<N>): string[] => {
    const out: string[] = [];
    for (let n: TreemapNode<N> | null = node; n && n.depth > 0; n = n.parent) out.push(n.data.name);
    return out.reverse();
  };

  const arcs: SunburstArc<N>[] = [];
  const byRing: number[][] = Array.from({ length: levels + 1 }, () => []);
  const place = (p: Part<N>, a0: number, a1: number, parent: number) => {
    const value = valueOf(p);
    let a = a0;
    for (const k of p.kids) {
      const span = value > 0 ? (k.node.value / value) * (a1 - a0) : 0;
      const r = k.node.depth - baseDepth;
      const index = arcs.length;
      const inner = hole + (r - 1) * ring;
      arcs.push({
        key: k.key,
        name: k.node.data.name,
        path: names(k.node),
        node: k.node,
        value: k.node.value,
        depth: k.node.depth,
        ring: r,
        branch: k.branch,
        parent,
        children: [],
        expandable: k.kids.length > 0,
        color: branches[k.branch]?.color ?? 'currentColor',
        opacity: opacityOf(r),
        startAngle: a,
        endAngle: a + span,
        innerRadius: r === 1 && hole <= 0 ? 0 : inner + gap / 2,
        outerRadius: Math.max(inner + gap / 2, inner + ring - gap / 2),
      });
      if (parent >= 0) arcs[parent]?.children.push(index);
      byRing[r]?.push(index);
      if (r < levels) place(k, a, a + span, index);
      a += span;
    }
  };
  if (center && levels > 0) place(center, 0, TAU, -1);

  // ---- 3. Marks (grouped per category and ring so equal styles batch) -------------------------
  const arcMark = (t: SunburstArc<N>, index: number, key = t.key): ArcMark => ({
    type: 'arc',
    key,
    cx,
    cy,
    innerRadius: t.innerRadius,
    outerRadius: t.outerRadius,
    startAngle: t.startAngle,
    endAngle: t.endAngle,
    cornerRadius: corner,
    padding: gap,
    fill: t.color,
    ...(t.opacity < 1 ? { fillOpacity: t.opacity } : {}),
    series: t.branch,
    index,
    enter: { endAngle: t.startAngle },
  });
  const order = arcs.map((_, i) => i);
  order.sort(
    (a, b) =>
      (arcs[a] as SunburstArc<N>).branch - (arcs[b] as SunburstArc<N>).branch ||
      (arcs[a] as SunburstArc<N>).ring - (arcs[b] as SunburstArc<N>).ring ||
      a - b,
  );
  const marks: Mark[] = order.map((i) => arcMark(arcs[i] as SunburstArc<N>, i));

  // ---- 4. Labels: along the radius, or across it where the arc is wider than deep ----------
  const labels: TextMark[] = [];
  if (spec.labels !== false) {
    const minText = (text: string) => estimateTextWidth(text.slice(0, 2) + '…', fs);
    for (const t of arcs) {
      const thick = t.outerRadius - t.innerRadius;
      const rm = (t.innerRadius + t.outerRadius) / 2;
      const sweep = t.endAngle - t.startAngle;
      const radial = sweep * rm >= fs + 3 ? thick - 8 : 0;
      const chord = 2 * rm * Math.sin(Math.min(sweep, Math.PI) / 2);
      const across = thick >= fs + 6 ? chord - 10 : 0;
      const full = estimateTextWidth(t.name, fs);
      const tangential = across > radial && full > radial;
      const room = tangential ? across : radial;
      if (room < minText(t.name)) continue;
      const text = truncateText(t.name, room, fs);
      if (!text) continue;
      const mid = (t.startAngle + t.endAngle) / 2;
      const p = polarToCartesian(cx, cy, rm, mid);
      // Never upside down: radial labels on the left read from the outside in, tangential
      // labels on the lower half turn over.
      const turn = ((mid % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      let deg = tangential ? (turn * 180) / Math.PI : ((turn - Math.PI / 2) * 180) / Math.PI;
      if (tangential ? turn > Math.PI / 2 && turn < (3 * Math.PI) / 2 : turn > Math.PI) deg -= 180;
      if (deg <= -180) deg += 360;
      if (deg > 180) deg -= 360;
      labels.push({
        key: `lbl|${t.key}`,
        x: p.x,
        y: p.y,
        text,
        anchor: 'middle',
        baseline: 'middle',
        rotate: Math.round(deg * 100) / 100,
        fontWeight: 600,
        ...(t.opacity < 0.7 ? { tone: 'primary' as const } : { fill: onFillColor(t.color) }),
      });
    }
  }

  // ---- 5. Queries ------------------------------------------------------------------------------
  const hitTest = (x: number, y: number): number => {
    const r = Math.hypot(x - cx, y - cy);
    if (!arcs.length) return -1;
    if (r < hole) return SUNBURST_CENTER;
    if (r > radius + 2) return -1;
    const level = Math.min(levels, Math.max(1, Math.ceil((r - hole) / (ring || 1))));
    const a = pointAngle(x, y, cx, cy);
    const list = byRing[level] ?? [];
    // Arcs of a ring are in angle order: binary search for the last start ≤ a.
    let lo = 0;
    let hi = list.length - 1;
    let found = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      const t = arcs[list[m] as number] as SunburstArc<N>;
      if (t.startAngle <= a) {
        found = m;
        lo = m + 1;
      } else hi = m - 1;
    }
    const i = found >= 0 ? (list[found] as number) : -1;
    const t = arcs[i];
    return t && a <= t.endAngle + 1e-9 ? i : -1;
  };

  const sortedRing = (level: number) => byRing[level] ?? [];

  return {
    arcs,
    branches,
    focus: {
      key: center && center !== full ? center.key : null,
      path: center ? names(center.node) : [],
      name: center ? center.node.data.name : '',
      value: center ? valueOf(center) : 0,
    },
    total,
    cx,
    cy,
    radius,
    hole,
    plot,
    marks,
    labels,
    hitTest,
    activeMarks(i) {
      const out: Mark[] = [];
      for (let j = i; j >= 0; j = arcs[j]?.parent ?? -1) {
        const t = arcs[j];
        if (!t) break;
        out.unshift({ ...arcMark(t, j, `active|${t.key}`), enter: undefined } as ArcMark);
      }
      return out;
    },
    anchor(i) {
      const t = arcs[i];
      if (!t) return { x: cx, y: cy };
      return polarToCartesian(cx, cy, t.outerRadius, (t.startAngle + t.endAngle) / 2);
    },
    neighbor(i, direction) {
      const t = arcs[i];
      if (!t) return arcs.length ? 0 : -1;
      if (direction === 'parent') return t.parent >= 0 ? t.parent : i;
      if (direction === 'child') return t.children[0] ?? i;
      const list = sortedRing(t.ring);
      const k = list.indexOf(i);
      const next = list[direction === 'next' ? k + 1 : k - 1];
      return next ?? i;
    },
  };
}
