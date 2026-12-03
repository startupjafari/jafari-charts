import { tidyTree } from '../algorithms/tidy-tree';
import { hierarchy, type HierarchyInput, type TreemapNode } from '../algorithms/treemap';
import { estimateTextWidth, truncateText } from '../formatting/text';
import { TAU } from '../layout/polar';
import type { LineMark, Mark, SymbolMark, TextMark } from '../scene/marks';
import type { Rect } from '../types';
import { childKeys } from './treemap';

// ---------------------------------------------------------------------------------------------
// Tree chart model: a tidy tree (Reingold–Tilford / Buchheim) drawn horizontally,
// vertically or radially, with collapsible nodes
// ---------------------------------------------------------------------------------------------

/** @internal */
export type TreeOrientation = 'horizontal' | 'vertical' | 'radial';
/** @internal */
export type TreeLinkShape = 'curved' | 'straight' | 'step';

/** @internal */
export interface TreeSpec<N extends HierarchyInput = HierarchyInput> {
  width: number;
  height: number;
  data: N;
  /** Keys of collapsed nodes: their descendants are not drawn. */
  collapsed?: ReadonlySet<string>;
  orientation?: TreeOrientation;
  link?: TreeLinkShape;
  /** Node colour (default `var(--jc-series-1)`). */
  color?: string;
  /** Node radius, px (default 4.5). */
  nodeRadius?: number;
  /** Names next to the nodes (default true). */
  labels?: boolean;
  fontSize?: number;
}

/** @internal */
export interface TreeNode<N extends HierarchyInput = HierarchyInput> {
  /** Stable identity: names from the root joined by `/` (siblings de-duplicated). */
  key: string;
  name: string;
  /** Names from the root down to this node (the root included). */
  path: string[];
  node: TreemapNode<N>;
  /** Own value, or the sum of the leaves below; NaN when the data has no values. */
  value: number;
  /** 0 = root. */
  depth: number;
  /** Node index of the parent among drawn nodes, or -1 for the root. */
  parent: number;
  /** Drawn children. */
  children: number[];
  /** Children in the data (also when collapsed). */
  childCount: number;
  /** True when the node has children that are hidden. */
  collapsed: boolean;
  x: number;
  y: number;
  /** Chart angle of a radial tree (0 at 12 o'clock, clockwise), else NaN. */
  angle: number;
}

/** A row of the data table: every node of the data, collapsed or not. @internal */
export interface TreeRow {
  key: string;
  path: string[];
  value: number;
}

/** @internal */
export interface TreeModel<N extends HierarchyInput = HierarchyInput> {
  /** Drawn nodes in reading order (pre-order: a parent, then its children top to bottom). */
  nodes: TreeNode<N>[];
  /** Every node of the data, pre-order. */
  rows: TreeRow[];
  /** True when any node carries a value. */
  hasValues: boolean;
  plot: Rect;
  marks: Mark[];
  labels: TextMark[];
  /** Node under the point (within a small radius), or -1. */
  hitTest(x: number, y: number): number;
  /** The node emphasised, with the links from the root to it. */
  activeMarks(index: number): Mark[];
  anchor(index: number): { x: number; y: number };
  /**
   * Keyboard neighbour: `parent`, `child` (first child), or the previous / next node of
   * the same depth in breadth order (`prev` / `next`). Returns the index itself at an edge.
   */
  neighbor(index: number, direction: 'parent' | 'child' | 'prev' | 'next'): number;
}

const SAMPLES = 16;

/** Flattens a hierarchy that may carry no values (a tree needs none). */
function hasAnyValue(node: HierarchyInput): boolean {
  if (node.children?.length) return node.children.some(hasAnyValue);
  return typeof node.value === 'number' && Number.isFinite(node.value);
}

/** @internal */
export function buildTreeModel<N extends HierarchyInput>(spec: TreeSpec<N>): TreeModel<N> {
  const fs = spec.fontSize ?? 11;
  const orientation = spec.orientation ?? 'horizontal';
  const linkShape = spec.link ?? 'curved';
  const color = spec.color ?? 'var(--jc-series-1)';
  const r = Math.max(1, spec.nodeRadius ?? 4.5);
  const collapsedKeys = spec.collapsed ?? new Set<string>();
  const showLabels = spec.labels !== false;
  const plot: Rect = {
    x: 0,
    y: 0,
    width: Math.max(0, spec.width),
    height: Math.max(0, spec.height),
  };
  const hasValues = hasAnyValue(spec.data);

  // ---- 1. Every node (table rows) and the drawn subtree ----------------------------------------
  const root = hierarchy(spec.data);
  const rows: TreeRow[] = [];
  const nodes: TreeNode<N>[] = [];
  const kids: number[][] = [];
  const pathOf = (n: TreemapNode<N>): string[] => {
    const out: string[] = [];
    for (let p: TreemapNode<N> | null = n; p; p = p.parent) out.push(p.data.name);
    return out.reverse();
  };
  // Iterative pre-order over the data: [node, key, drawn parent index or -2 when hidden].
  // The root's key is '' (it has no siblings); below it keys join names with '/'.
  const stack: Array<[TreemapNode<N>, string, number]> = [[root, '', -1]];
  while (stack.length) {
    const [n, key, parent] = stack.pop() as [TreemapNode<N>, string, number];
    const value = hasValues ? n.value : Number.NaN;
    const path = pathOf(n);
    rows.push({ key, path, value });
    let index = -2;
    const isCollapsed = collapsedKeys.has(key) && n.children.length > 0;
    if (parent !== -2) {
      index = nodes.length;
      nodes.push({
        key,
        name: n.data.name,
        path,
        node: n,
        value,
        depth: n.depth,
        parent,
        children: [],
        childCount: n.children.length,
        collapsed: isCollapsed,
        x: 0,
        y: 0,
        angle: Number.NaN,
      });
      kids.push([]);
      if (parent >= 0) {
        nodes[parent]?.children.push(index);
        kids[parent]?.push(index);
      }
    }
    const keys = childKeys(key, n.children);
    const childParent = index >= 0 && !isCollapsed ? index : -2;
    for (let i = n.children.length - 1; i >= 0; i--)
      stack.push([n.children[i] as TreemapNode<N>, keys[i] as string, childParent]);
  }

  // ---- 2. Tidy layout in breadth units ------------------------------------------------------
  const radial = orientation === 'radial';
  const breadth = nodes.length
    ? tidyTree(kids, 0, (a, b) => {
        const s = nodes[a]?.parent === nodes[b]?.parent ? 1 : 2;
        return radial ? s / Math.max(1, nodes[a]?.depth ?? 1) : s;
      })
    : new Float64Array(0);
  let bMin = Number.POSITIVE_INFINITY;
  let bMax = Number.NEGATIVE_INFINITY;
  let maxDepth = 0;
  nodes.forEach((d, i) => {
    const b = breadth[i] as number;
    bMin = Math.min(bMin, b);
    bMax = Math.max(bMax, b);
    maxDepth = Math.max(maxDepth, d.depth);
  });
  const leafLike = (d: TreeNode<N>) => d.children.length === 0;
  const labelWidth = (d: TreeNode<N>) => estimateTextWidth(d.name, fs);

  // ---- 3. Pixels ----------------------------------------------------------------------------
  const pad = r + 4;
  let leftRoom = 0;
  let rightRoom = 0;
  if (orientation === 'horizontal') {
    let leafMax = 0;
    for (const d of nodes) if (leafLike(d)) leafMax = Math.max(leafMax, labelWidth(d));
    const rootW = nodes[0] && !leafLike(nodes[0]) ? labelWidth(nodes[0]) : 0;
    leftRoom = showLabels ? Math.min(plot.width * 0.22, rootW + 10) : 0;
    rightRoom = showLabels ? Math.min(plot.width * 0.3, leafMax + 10) : 0;
    const x0 = plot.x + pad + leftRoom;
    const x1 = plot.x + plot.width - pad - rightRoom;
    const y0 = plot.y + Math.max(pad, fs / 2 + 2);
    const y1 = plot.y + plot.height - Math.max(pad, fs / 2 + 2);
    nodes.forEach((d, i) => {
      d.x = maxDepth > 0 ? x0 + (d.depth / maxDepth) * (x1 - x0) : (x0 + x1) / 2;
      d.y =
        bMax > bMin
          ? y0 + (((breadth[i] as number) - bMin) / (bMax - bMin)) * (y1 - y0)
          : (y0 + y1) / 2;
    });
  } else if (orientation === 'vertical') {
    const y0 = plot.y + pad + (showLabels ? fs + 2 : 0);
    const y1 = plot.y + plot.height - pad - (showLabels ? fs + 6 : 0);
    const x0 = plot.x + pad + 24;
    const x1 = plot.x + plot.width - pad - 24;
    nodes.forEach((d, i) => {
      d.y = maxDepth > 0 ? y0 + (d.depth / maxDepth) * (y1 - y0) : (y0 + y1) / 2;
      d.x =
        bMax > bMin
          ? x0 + (((breadth[i] as number) - bMin) / (bMax - bMin)) * (x1 - x0)
          : (x0 + x1) / 2;
    });
  } else {
    let leafMax = 0;
    for (const d of nodes) if (leafLike(d)) leafMax = Math.max(leafMax, labelWidth(d));
    const half = Math.min(plot.width, plot.height) / 2;
    const room = showLabels ? Math.min(half * 0.32, leafMax + 8) : 0;
    const R = Math.max(0, half - pad - room);
    const cx = plot.x + plot.width / 2;
    const cy = plot.y + plot.height / 2;
    // A full turn, leaving one sibling gap between the last and the first leaf.
    const span = bMax - bMin;
    const unit = span > 0 ? TAU / (span + span / Math.max(1, nodes.filter(leafLike).length)) : 0;
    nodes.forEach((d, i) => {
      const a = ((breadth[i] as number) - bMin) * unit;
      const rad = maxDepth > 0 ? (d.depth / maxDepth) * R : 0;
      d.angle = a;
      d.x = cx + rad * Math.sin(a);
      d.y = cy - rad * Math.cos(a);
    });
  }

  // ---- 4. Links -----------------------------------------------------------------------------
  const cxr = plot.x + plot.width / 2;
  const cyr = plot.y + plot.height / 2;
  const linkPoints = (p: TreeNode<N>, c: TreeNode<N>): [Float64Array, Float64Array] => {
    if (linkShape === 'straight') return [Float64Array.of(p.x, c.x), Float64Array.of(p.y, c.y)];
    if (radial) {
      const r0 = Math.hypot(p.x - cxr, p.y - cyr);
      const r1 = Math.hypot(c.x - cxr, c.y - cyr);
      const a0 = p.depth === 0 ? c.angle : p.angle;
      const a1 = c.angle;
      const xs = new Float64Array(SAMPLES + 1);
      const ys = new Float64Array(SAMPLES + 1);
      const rm = (r0 + r1) / 2;
      for (let k = 0; k <= SAMPLES; k++) {
        const u = k / SAMPLES;
        let a: number;
        let rad: number;
        if (linkShape === 'step') {
          // Out along the parent's angle, around the mid circle, out to the child.
          if (u < 1 / 3) {
            a = a0;
            rad = r0 + (rm - r0) * u * 3;
          } else if (u < 2 / 3) {
            a = a0 + (a1 - a0) * (u - 1 / 3) * 3;
            rad = rm;
          } else {
            a = a1;
            rad = rm + (r1 - rm) * (u - 2 / 3) * 3;
          }
        } else {
          const v = 1 - u;
          a = (v * v * v + 3 * v * v * u) * a0 + (3 * v * u * u + u * u * u) * a1;
          rad = v * v * v * r0 + 3 * v * v * u * rm + 3 * v * u * u * rm + u * u * u * r1;
        }
        xs[k] = cxr + rad * Math.sin(a);
        ys[k] = cyr - rad * Math.cos(a);
      }
      return [xs, ys];
    }
    const along = orientation === 'horizontal';
    const p0 = along ? p.x : p.y;
    const p1 = along ? c.x : c.y;
    const q0 = along ? p.y : p.x;
    const q1 = along ? c.y : c.x;
    const m = (p0 + p1) / 2;
    let as: number[];
    let bs: number[];
    if (linkShape === 'step') {
      as = [p0, m, m, p1];
      bs = [q0, q0, q1, q1];
    } else {
      as = [];
      bs = [];
      for (let k = 0; k <= SAMPLES; k++) {
        const u = k / SAMPLES;
        const v = 1 - u;
        as.push(v * v * v * p0 + 3 * v * v * u * m + 3 * v * u * u * m + u * u * u * p1);
        bs.push((v * v * v + 3 * v * v * u) * q0 + (3 * v * u * u + u * u * u) * q1);
      }
    }
    return along
      ? [Float64Array.from(as), Float64Array.from(bs)]
      : [Float64Array.from(bs), Float64Array.from(as)];
  };
  const linkMark = (c: TreeNode<N>, key: string, active: boolean): LineMark | null => {
    const p = nodes[c.parent];
    if (!p) return null;
    const [xs, ys] = linkPoints(p, c);
    return {
      type: 'line',
      key,
      xs,
      ys,
      curve: 'linear',
      stroke: active ? color : 'var(--jc-text-muted)',
      strokeWidth: active ? 2 : 1.25,
      ...(active ? {} : { strokeOpacity: 0.55 }),
      series: 0,
      enter: { opacity: 0 },
    };
  };

  // ---- 5. Nodes: leaves filled, open parents hollow, collapsed parents filled and larger -----
  const nodeMark = (d: TreeNode<N>, index: number, key: string, grow = 0): SymbolMark => {
    const open = d.children.length > 0;
    const size = (d.collapsed ? r + 1 : r) * 2 + grow;
    return {
      type: 'symbol',
      key,
      xs: Float64Array.of(d.x),
      ys: Float64Array.of(d.y),
      size,
      shape: 'circle',
      fill: open ? 'var(--jc-bg)' : color,
      stroke: open ? color : 'var(--jc-bg)',
      strokeWidth: open ? 3 : 2,
      series: 0,
      index,
      enter: { size: 0 },
    };
  };
  const marks: Mark[] = [];
  for (const d of nodes) {
    const m = linkMark(d, `link|${d.key}`, false);
    if (m) marks.push(m);
  }
  // Grouped by style so consecutive symbols batch into few paths.
  const kinds = (d: TreeNode<N>) => (d.children.length ? 0 : d.collapsed ? 2 : 1);
  const byKind = nodes
    .map((_, i) => i)
    .sort((a, b) => {
      return kinds(nodes[a] as TreeNode<N>) - kinds(nodes[b] as TreeNode<N>) || a - b;
    });
  for (const i of byKind) {
    const d = nodes[i] as TreeNode<N>;
    marks.push(nodeMark(d, i, `node|${d.key}`));
  }

  const sameDepth = new Map<number, number[]>();
  nodes.forEach((d, i) => {
    const list = sameDepth.get(d.depth);
    if (list) list.push(i);
    else sameDepth.set(d.depth, [i]);
  });
  const rank = new Int32Array(nodes.length);
  for (const list of sameDepth.values()) {
    list.sort((a, b) => (breadth[a] as number) - (breadth[b] as number) || a - b);
    list.forEach((j, k) => (rank[j] = k));
  }

  // ---- 6. Labels ------------------------------------------------------------------------------
  const labels: TextMark[] = [];
  if (showLabels) {
    const depthStep =
      orientation === 'horizontal' && maxDepth > 0
        ? (plot.width - 2 * pad - leftRoom - rightRoom) / maxDepth
        : 0;
    const spacing = (i: number) => {
      // Distance to the closest node of the same depth (room for a label across the tree).
      const d = nodes[i] as TreeNode<N>;
      const list = sameDepth.get(d.depth) ?? [];
      const k = rank[i] as number;
      let best = Number.POSITIVE_INFINITY;
      for (const j of [list[k - 1], list[k + 1]]) {
        const o = j === undefined ? undefined : nodes[j];
        if (o) best = Math.min(best, Math.hypot(o.x - d.x, o.y - d.y));
      }
      return best;
    };
    nodes.forEach((d, i) => {
      const leaf = leafLike(d);
      const suffix = d.collapsed ? ` (+${d.childCount})` : '';
      if (orientation === 'horizontal') {
        if (!leaf && spacing(i) < fs + 2 && d.depth > 0) return;
        if (leaf && spacing(i) < fs - 1) return;
        const room = leaf ? rightRoom - 6 : d.depth === 0 ? leftRoom - 4 : depthStep - r * 2 - 10;
        const text = truncateText(d.name + suffix, room, fs);
        if (!text) return;
        labels.push({
          key: `lbl|${d.key}`,
          x: leaf ? d.x + r + 5 : d.x - r - 5,
          y: d.y,
          text,
          anchor: leaf ? 'start' : 'end',
          baseline: 'middle',
          tone: leaf ? 'secondary' : 'primary',
          ...(leaf ? {} : { fontWeight: 600 }),
        });
      } else if (orientation === 'vertical') {
        const room = Math.min(spacing(i), 160) - 6;
        const text = truncateText(d.name + suffix, room, fs);
        if (!text) return;
        labels.push({
          key: `lbl|${d.key}`,
          x: d.x,
          y: leaf ? d.y + r + 4 + fs / 2 : d.y - r - 3 - fs / 2,
          text,
          anchor: 'middle',
          baseline: 'middle',
          tone: leaf ? 'secondary' : 'primary',
          ...(leaf ? {} : { fontWeight: 600 }),
        });
      } else {
        const a = d.angle;
        if (!leaf && d.depth > 0) return; // inner nodes: names in the tooltip, rings stay clean
        if (leaf && spacing(i) < fs - 2) return;
        const right = a < Math.PI;
        const out = d.depth === 0 ? 0 : r + 4;
        let deg = ((a - Math.PI / 2) * 180) / Math.PI;
        if (!right) deg += 180;
        const half = Math.min(plot.width, plot.height) / 2;
        const room = d.depth === 0 ? half / 2 : half * 0.32 - 4;
        const text = truncateText(d.name + suffix, room, fs);
        if (!text) return;
        const x = d.depth === 0 ? d.x : d.x + out * Math.sin(a);
        const y = d.depth === 0 ? d.y - r - 4 - fs / 2 : d.y - out * Math.cos(a);
        labels.push({
          key: `lbl|${d.key}`,
          x,
          y,
          text,
          anchor: d.depth === 0 ? 'middle' : right ? 'start' : 'end',
          baseline: 'middle',
          ...(d.depth === 0 ? {} : { rotate: Math.round(deg * 100) / 100 }),
          tone: d.depth === 0 ? 'primary' : 'secondary',
          ...(d.depth === 0 ? { fontWeight: 600 } : {}),
        });
      }
    });
  }

  // ---- 7. Queries -----------------------------------------------------------------------------
  const reach = Math.max(r + 6, 10);
  const hitTest = (x: number, y: number): number => {
    let best = -1;
    let bestD = reach * reach;
    nodes.forEach((d, i) => {
      const dd = (d.x - x) ** 2 + (d.y - y) ** 2;
      if (dd <= bestD) {
        bestD = dd;
        best = i;
      }
    });
    return best;
  };
  return {
    nodes,
    rows,
    hasValues,
    plot,
    marks,
    labels,
    hitTest,
    activeMarks(i) {
      const d = nodes[i];
      if (!d) return [];
      const out: Mark[] = [];
      for (let c: TreeNode<N> | undefined = d; c && c.parent >= 0; c = nodes[c.parent]) {
        const m = linkMark(c, `active|link|${c.key}`, true);
        if (m) out.unshift({ ...m, enter: undefined });
      }
      out.push({ ...nodeMark(d, i, `active|${d.key}`, 4), enter: undefined });
      return out;
    },
    anchor(i) {
      const d = nodes[i];
      return d ? { x: d.x, y: d.y } : { x: plot.x + plot.width / 2, y: plot.y + plot.height / 2 };
    },
    neighbor(i, direction) {
      const d = nodes[i];
      if (!d) return nodes.length ? 0 : -1;
      if (direction === 'parent') return d.parent >= 0 ? d.parent : i;
      if (direction === 'child') return d.children[0] ?? i;
      const list = sameDepth.get(d.depth) ?? [];
      const k = (rank[i] as number) + (direction === 'next' ? 1 : -1);
      return list[k] ?? i;
    },
  };
}
