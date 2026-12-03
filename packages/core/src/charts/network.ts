import { estimateTextWidth, truncateText } from '../formatting/text';
import type { Mark, RuleMark, SymbolMark, TextMark } from '../scene/marks';
import type { Rect } from '../types';
import type { ViewWindow } from './geo';

// ---------------------------------------------------------------------------------------------
// Network chart model: positions from `forceLayout` (layout units) fitted to the plot, with
// a zoom window; links as rules (batched), nodes as one symbol batch per group
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface NetworkSpec {
  width: number;
  height: number;
  /** Positions in layout units (after dragging). */
  x: ArrayLike<number>;
  y: ArrayLike<number>;
  /** Layout box `[x0, y0, x1, y1]` the plot is fitted to (keeps the view still while dragging). */
  extent: readonly [number, number, number, number];
  names: readonly string[];
  /** Group (legend entry) per node. */
  groups: ArrayLike<number>;
  /** Colour per group. */
  colors: readonly string[];
  /** Node radius per node, px. */
  radii: ArrayLike<number>;
  links: readonly { source: number; target: number }[];
  /** Line width per link, px (default 1). */
  linkWidths?: ArrayLike<number>;
  /** Hidden groups. */
  hidden?: ReadonlySet<number>;
  view?: ViewWindow | null;
  /** Node names: always, never, or when few nodes are on screen (default `auto`, ≤ 40). */
  labels?: boolean | 'auto';
  fontSize?: number;
  /** Space around the fitted graph, px (default 16). */
  padding?: number;
}

/** @internal */
export interface NetworkNode {
  index: number;
  name: string;
  group: number;
  color: string;
  radius: number;
  /** Screen position. */
  x: number;
  y: number;
  visible: boolean;
  degree: number;
  /** Indices into `links` of the visible links of the node. */
  links: number[];
}

/**
 * Item positions: nodes `0 … nodes − 1`, then links.
 *
 * @internal
 */
export interface NetworkModel {
  plot: Rect;
  nodes: NetworkNode[];
  /** Links between visible nodes (`input` = index in the spec). */
  links: Array<{ input: number; source: number; target: number; width: number }>;
  /** Layout units → screen. */
  toScreen(x: number, y: number): { x: number; y: number };
  /** Screen → layout units (dragging). */
  toLayout(x: number, y: number): { x: number; y: number };
  marks: Mark[];
  labels: TextMark[];
  hitTest(x: number, y: number): number;
  /** Node under the point (no links), or -1. */
  hitNode(x: number, y: number): number;
  activeMarks(position: number): Mark[];
  anchor(position: number): { x: number; y: number };
  neighbor(node: number, direction: 'up' | 'down' | 'left' | 'right'): number;
}

/** @internal */
export function buildNetworkModel(spec: NetworkSpec): NetworkModel {
  const fs = spec.fontSize ?? 11;
  const plot: Rect = {
    x: 0,
    y: 0,
    width: Math.max(0, spec.width),
    height: Math.max(0, spec.height),
  };
  const n = spec.names.length;
  const hidden = spec.hidden ?? new Set<number>();
  const pad = spec.padding ?? 16;

  // Fit the layout box (uniform scale, at most 2× so tiny graphs do not sprawl).
  const [ex0, ey0, ex1, ey1] = spec.extent;
  const bw = Math.max(1e-9, ex1 - ex0);
  const bh = Math.max(1e-9, ey1 - ey0);
  const fitScale = Math.min(2, (plot.width - pad * 2) / bw, (plot.height - pad * 2) / bh);
  const s0 = Number.isFinite(fitScale) && fitScale > 0 ? fitScale : 1;
  const fx = plot.x + plot.width / 2 - ((ex0 + ex1) / 2) * s0;
  const fy = plot.y + plot.height / 2 - ((ey0 + ey1) / 2) * s0;
  const view = spec.view;
  const kx = view ? plot.width / Math.max(1e-9, view.x[1] - view.x[0]) : 1;
  const ky = view ? plot.height / Math.max(1e-9, view.y[1] - view.y[0]) : 1;
  const ox = view ? plot.x - view.x[0] * kx : 0;
  const oy = view ? plot.y - view.y[0] * ky : 0;
  const toScreen = (x: number, y: number) => ({
    x: (x * s0 + fx) * kx + ox,
    y: (y * s0 + fy) * ky + oy,
  });
  const toLayout = (x: number, y: number) => ({
    x: ((x - ox) / kx - fx) / s0,
    y: ((y - oy) / ky - fy) / s0,
  });

  const nodes: NetworkNode[] = [];
  for (let i = 0; i < n; i++) {
    const group = (spec.groups[i] as number) ?? 0;
    const p = toScreen(spec.x[i] as number, spec.y[i] as number);
    nodes.push({
      index: i,
      name: spec.names[i] ?? '',
      group,
      color: spec.colors[group] ?? spec.colors[0] ?? 'currentColor',
      radius: Math.max(1, (spec.radii[i] as number) || 4),
      x: p.x,
      y: p.y,
      visible: !hidden.has(group) && Number.isFinite(p.x) && Number.isFinite(p.y),
      degree: 0,
      links: [],
    });
  }
  const links: NetworkModel['links'] = [];
  spec.links.forEach((l, input) => {
    const s = nodes[l.source];
    const t = nodes[l.target];
    if (!s || !t || l.source === l.target) return;
    s.degree++;
    t.degree++;
    if (!s.visible || !t.visible) return;
    const k = links.length;
    links.push({
      input,
      source: l.source,
      target: l.target,
      width: Math.max(0.5, (spec.linkWidths?.[input] as number) || 1),
    });
    s.links.push(k);
    t.links.push(k);
  });

  // ---- Marks -------------------------------------------------------------------------------
  const ruleMark = (k: number, key: string, active: string | null): RuleMark => {
    const l = links[k] as (typeof links)[number];
    const s = nodes[l.source] as NetworkNode;
    const t = nodes[l.target] as NetworkNode;
    return {
      type: 'rule',
      key,
      x1: s.x,
      y1: s.y,
      x2: t.x,
      y2: t.y,
      stroke: active ?? 'var(--jc-text-muted)',
      strokeWidth: active ? l.width + 0.75 : l.width,
      strokeOpacity: active ? 0.9 : 0.4,
      series: -1,
      index: n + k,
    };
  };
  const linkOrder = links
    .map((_, k) => k)
    .sort(
      (a, b) =>
        (links[a] as (typeof links)[number]).width - (links[b] as (typeof links)[number]).width ||
        a - b,
    );
  const marks: Mark[] = linkOrder.map((k) =>
    ruleMark(k, `link|${(links[k] as (typeof links)[number]).input}`, null),
  );
  const groupIds = [...new Set(nodes.filter((d) => d.visible).map((d) => d.group))].sort(
    (a, b) => a - b,
  );
  for (const g of groupIds) {
    const members = nodes.filter((d) => d.visible && d.group === g);
    marks.push({
      type: 'symbol',
      key: `nodes|${g}`,
      xs: Float64Array.from(members, (d) => d.x),
      ys: Float64Array.from(members, (d) => d.y),
      size: Float64Array.from(members, (d) => d.radius * 2),
      indices: Uint32Array.from(members, (d) => d.index),
      shape: 'circle',
      fill: members[0]?.color ?? 'currentColor',
      stroke: 'var(--jc-bg)',
      strokeWidth: 1.5,
      series: g,
      enter: { size: 0 },
    });
  }

  // ---- Labels: when few nodes are on screen ------------------------------------------------
  const onScreen = (d: NetworkNode) =>
    d.visible &&
    d.x >= plot.x &&
    d.x <= plot.x + plot.width &&
    d.y >= plot.y &&
    d.y <= plot.y + plot.height;
  const shown = nodes.filter(onScreen);
  const labelMode = spec.labels ?? 'auto';
  const labels: TextMark[] = [];
  if (labelMode === true || (labelMode === 'auto' && shown.length <= 40)) {
    for (const d of shown) {
      const room = Math.min(140, plot.x + plot.width - (d.x + d.radius + 4));
      const text = truncateText(d.name, room, fs);
      if (!text || estimateTextWidth(text, fs) <= 0) continue;
      labels.push({
        key: `lbl|${d.index}`,
        x: d.x + d.radius + 4,
        y: d.y,
        text,
        anchor: 'start',
        baseline: 'middle',
        tone: 'secondary',
      });
    }
  }

  // ---- Queries -----------------------------------------------------------------------------
  const hitNode = (x: number, y: number): number => {
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (const d of nodes) {
      if (!d.visible) continue;
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist <= d.radius + 4 && dist < bestD) {
        bestD = dist;
        best = d.index;
      }
    }
    return best;
  };
  const hitTest = (x: number, y: number): number => {
    if (x < plot.x || x > plot.x + plot.width || y < plot.y || y > plot.y + plot.height) return -1;
    const node = hitNode(x, y);
    if (node >= 0) return node;
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    links.forEach((l, k) => {
      const s = nodes[l.source] as NetworkNode;
      const t = nodes[l.target] as NetworkNode;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const len2 = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((x - s.x) * dx + (y - s.y) * dy) / len2));
      const d = Math.hypot(s.x + u * dx - x, s.y + u * dy - y);
      if (d <= Math.max(3, l.width / 2 + 2) && d < bestD) {
        bestD = d;
        best = n + k;
      }
    });
    return best;
  };
  const nodeMark = (d: NetworkNode, key: string, grow: number): SymbolMark => ({
    type: 'symbol',
    key,
    xs: Float64Array.of(d.x),
    ys: Float64Array.of(d.y),
    size: d.radius * 2 + grow,
    shape: 'circle',
    fill: d.color,
    stroke: 'var(--jc-bg)',
    strokeWidth: 2,
    series: d.group,
  });
  const activeMarks = (p: number): Mark[] => {
    if (p >= n) {
      const l = links[p - n];
      if (!l) return [];
      const s = nodes[l.source] as NetworkNode;
      return [
        ruleMark(p - n, `active|link|${l.input}`, s.color),
        nodeMark(s, `active|n|${l.source}`, 2),
        nodeMark(nodes[l.target] as NetworkNode, `active|n|${l.target}`, 2),
      ];
    }
    const d = nodes[p];
    if (!d || !d.visible) return [];
    const out: Mark[] = d.links.map((k) =>
      ruleMark(k, `active|link|${(links[k] as (typeof links)[number]).input}`, d.color),
    );
    for (const k of d.links) {
      const l = links[k] as (typeof links)[number];
      const o = nodes[l.source === p ? l.target : l.source] as NetworkNode;
      out.push(nodeMark(o, `active|n|${o.index}`, 0));
    }
    out.push(nodeMark(d, `active|n|${p}`, 4));
    return out;
  };
  const anchor = (p: number) => {
    if (p >= n) {
      const l = links[p - n];
      if (!l) return { x: plot.x, y: plot.y };
      const s = nodes[l.source] as NetworkNode;
      const t = nodes[l.target] as NetworkNode;
      return { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 };
    }
    const d = nodes[p];
    return d ? { x: d.x, y: d.y - d.radius } : { x: plot.x, y: plot.y };
  };
  const neighbor = (i: number, direction: 'up' | 'down' | 'left' | 'right') => {
    const d = nodes[i];
    if (!d) return -1;
    let best = -1;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const o of nodes) {
      if (o.index === i || !o.visible) continue;
      const dx = o.x - d.x;
      const dy = o.y - d.y;
      const along =
        direction === 'right' ? dx : direction === 'left' ? -dx : direction === 'down' ? dy : -dy;
      const across = direction === 'left' || direction === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 0.5) continue;
      const score = along + across * 2;
      if (score < bestScore) {
        bestScore = score;
        best = o.index;
      }
    }
    return best;
  };

  return {
    plot,
    nodes,
    links,
    toScreen,
    toLayout,
    marks,
    labels,
    hitTest,
    hitNode,
    activeMarks,
    anchor,
    neighbor,
  };
}
