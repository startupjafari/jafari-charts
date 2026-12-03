import { sankeyLayout, type SankeyAlign, type SankeyLinkInput } from '../algorithms/sankey';
import { formatAuto } from '../formatting/number';
import { estimateTextWidth, truncateText } from '../formatting/text';
import type { Mark, Paint, PolygonMark, RectMark, TextMark } from '../scene/marks';
import type { Rect } from '../types';

// ---------------------------------------------------------------------------------------------
// Sankey chart model: nodes as rects, links as filled bands (polygons along cubic curves)
// ---------------------------------------------------------------------------------------------

/** @internal */
export interface SankeySpec {
  width: number;
  height: number;
  /** Node names (labels, tooltips), by index. */
  names: readonly string[];
  /** Node colours, by index. */
  colors: readonly string[];
  links: readonly SankeyLinkInput[];
  /** Flow direction (default `horizontal`: left to right). */
  orientation?: 'horizontal' | 'vertical';
  nodeWidth?: number;
  nodePadding?: number;
  align?: SankeyAlign;
  iterations?: number;
  /** Band colour: the source node's, the target node's, a gradient between them, or a CSS colour. */
  linkColor?: 'source' | 'target' | 'gradient' | (string & {});
  /** Fill opacity of the bands (default 0.4). */
  linkOpacity?: number;
  /** Node names (and values where they fit) next to the nodes (default true). */
  labels?: boolean;
  cornerRadius?: number;
  fontSize?: number;
  locale?: string;
  formatValue?: (value: number) => string;
}

/** @internal */
export interface SankeyNode {
  index: number;
  name: string;
  color: string;
  value: number;
  incoming: number;
  outgoing: number;
  layer: number;
  /** Indices into `links` of the flows entering and leaving the node. */
  inLinks: number[];
  outLinks: number[];
  x: number;
  y: number;
  width: number;
  height: number;
}

/** @internal */
export interface SankeyLink {
  /** Index of the link in the input. */
  input: number;
  source: number;
  target: number;
  value: number;
  /** Band breadth, px. */
  width: number;
  color: Paint;
  /** Band outline: the source edge then the target edge back. */
  xs: Float64Array;
  ys: Float64Array;
}

/**
 * Item positions: nodes `0 … nodes.length − 1`, then links.
 *
 * @internal
 */
export interface SankeyModel {
  /** Every input node (`value` 0 and `layer` -1 when it has no flows). */
  nodes: SankeyNode[];
  /** Drawn links. */
  links: SankeyLink[];
  /** Input indices of links dropped because they close a cycle. */
  cycles: number[];
  /** Node indices per column, ordered across the flow. */
  layers: number[][];
  plot: Rect;
  marks: Mark[];
  labels: TextMark[];
  /** Item under the point (a node, else the topmost band), or -1. */
  hitTest(x: number, y: number): number;
  /** The item with its connections: a node with its bands and neighbours, a band with its ends. */
  activeMarks(position: number): Mark[];
  anchor(position: number): { x: number; y: number };
  /** Keyboard neighbour among nodes: across columns (nearest), or within a column. */
  neighbor(node: number, direction: 'nextLayer' | 'prevLayer' | 'next' | 'prev'): number;
}

const SAMPLES = 24;

/** @internal */
export function buildSankeyModel(spec: SankeySpec): SankeyModel {
  const fs = spec.fontSize ?? 11;
  const vertical = spec.orientation === 'vertical';
  const showLabels = spec.labels !== false;
  const locale = spec.locale ?? 'en';
  const fv = spec.formatValue ?? ((v: number) => formatAuto(v, locale));
  const radius = spec.cornerRadius ?? 2;
  const opacity = spec.linkOpacity ?? 0.4;
  const n = spec.names.length;

  // Vertical flows keep a label line above the first row and below the others.
  const margin = vertical && showLabels ? fs + 8 : 0;
  const plot: Rect = {
    x: 0,
    y: margin,
    width: Math.max(0, spec.width),
    height: Math.max(0, spec.height - margin * 2),
  };
  const layout = sankeyLayout(n, spec.links, {
    along: vertical ? plot.height : plot.width,
    across: vertical ? plot.width : plot.height,
    ...(spec.nodeWidth !== undefined ? { nodeWidth: spec.nodeWidth } : {}),
    ...(spec.nodePadding !== undefined ? { nodePadding: spec.nodePadding } : {}),
    ...(spec.align ? { align: spec.align } : {}),
    ...(spec.iterations !== undefined ? { iterations: spec.iterations } : {}),
  });
  // Layout space (a = along the flow, b = across) → pixels.
  const px = (a: number, b: number) => (vertical ? plot.x + b : plot.x + a);
  const py = (a: number, b: number) => (vertical ? plot.y + a : plot.y + b);

  const colorOf = (i: number) => spec.colors[i] ?? 'currentColor';
  const linkIndex = new Map<number, number>();
  layout.links.forEach((l, k) => linkIndex.set(l.index, k));
  const nodes: SankeyNode[] = layout.nodes.map((d) => {
    const x0 = px(d.a0, d.b0);
    const y0 = py(d.a0, d.b0);
    const x1 = px(d.a1, d.b1);
    const y1 = py(d.a1, d.b1);
    return {
      index: d.index,
      name: spec.names[d.index] ?? '',
      color: colorOf(d.index),
      value: d.value,
      incoming: d.incoming,
      outgoing: d.outgoing,
      layer: d.layer,
      inLinks: d.inLinks.map((i) => linkIndex.get(i) as number),
      outLinks: d.outLinks.map((i) => linkIndex.get(i) as number),
      x: Math.min(x0, x1),
      y: Math.min(y0, y1),
      width: Math.abs(x1 - x0),
      height: Math.max(d.value > 0 ? 1 : 0, Math.abs(y1 - y0)),
    };
  });

  const linkPaint = (s: SankeyNode, t: SankeyNode): Paint => {
    const mode = spec.linkColor ?? 'source';
    if (mode === 'source') return s.color;
    if (mode === 'target') return t.color;
    if (mode !== 'gradient') return mode;
    const a = vertical ? s.y + s.height : s.x + s.width;
    const b = vertical ? t.y : t.x;
    return {
      type: 'linear-gradient',
      x1: vertical ? 0 : a,
      y1: vertical ? a : 0,
      x2: vertical ? 0 : b,
      y2: vertical ? b : 0,
      stops: [
        { offset: 0, color: s.color, opacity: 1 },
        { offset: 1, color: t.color, opacity: 1 },
      ],
    };
  };

  const links: SankeyLink[] = layout.links.map((l) => {
    const s = layout.nodes[l.source];
    const t = layout.nodes[l.target];
    const w = Math.max(1, l.width);
    const a0 = s ? s.a1 : 0;
    const a1 = t ? t.a0 : 0;
    const am = (a0 + a1) / 2;
    const xs = new Float64Array((SAMPLES + 1) * 2);
    const ys = new Float64Array((SAMPLES + 1) * 2);
    // Cubic Bézier with tangents along the flow at both ends: (a0,b0) (am,b0) (am,b1) (a1,b1).
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const v = 1 - u;
      const a = v * v * v * a0 + 3 * v * v * u * am + 3 * v * u * u * am + u * u * u * a1;
      const b = (v * v * v + 3 * v * v * u) * l.b0 + (3 * v * u * u + u * u * u) * l.b1;
      const back = 2 * SAMPLES + 1 - k;
      xs[k] = px(a, b - w / 2);
      ys[k] = py(a, b - w / 2);
      xs[back] = px(a, b + w / 2);
      ys[back] = py(a, b + w / 2);
    }
    return {
      input: l.index,
      source: l.source,
      target: l.target,
      value: l.value,
      width: l.width,
      color: linkPaint(nodes[l.source] as SankeyNode, nodes[l.target] as SankeyNode),
      xs,
      ys,
    };
  });

  // ---- Marks: bands below, nodes above -------------------------------------------------------
  const bandMark = (l: SankeyLink, k: number, key: string, alpha: number): PolygonMark => {
    const s = nodes[l.source] as SankeyNode;
    const start = vertical ? s.y + s.height : s.x + s.width;
    const enterXs = vertical ? l.xs : l.xs.map(() => start);
    const enterYs = vertical ? l.ys.map(() => start) : l.ys;
    return {
      type: 'polygon',
      key,
      xs: l.xs,
      ys: l.ys,
      closed: true,
      fill: l.color,
      fillOpacity: alpha,
      series: l.source,
      index: n + k,
      enter: { xs: enterXs, ys: enterYs },
    };
  };
  const nodeMark = (d: SankeyNode, key: string): RectMark => ({
    type: 'rect',
    key,
    x: d.x,
    y: d.y,
    width: d.width,
    height: d.height,
    radius: Math.min(radius, d.width / 2, d.height / 2),
    fill: d.color,
    series: d.index,
    index: d.index,
    enter: vertical ? { y: d.y + d.height / 2, height: 0 } : { x: d.x + d.width / 2, width: 0 },
  });
  const linkKey = (l: SankeyLink) => `link|${l.input}`;
  const marks: Mark[] = [
    ...links.map((l, k) => bandMark(l, k, linkKey(l), opacity)),
    ...nodes.filter((d) => d.value > 0).map((d) => nodeMark(d, `node|${d.index}`)),
  ];

  // ---- Labels --------------------------------------------------------------------------------
  const labels: TextMark[] = [];
  if (showLabels) {
    const lastLayer = layout.layers.length - 1;
    const gapAlong =
      layout.layers.length > 1
        ? (vertical ? plot.height : plot.width) / (layout.layers.length - 1) -
          (nodes.find((d) => d.value > 0)?.[vertical ? 'height' : 'width'] ?? 0)
        : (vertical ? plot.height : plot.width) / 2;
    for (const d of nodes) {
      if (!(d.value > 0)) continue;
      const value = fv(d.value);
      if (!vertical) {
        const right = d.layer < lastLayer || lastLayer === 0;
        const room = Math.max(0, gapAlong - 14);
        const name = truncateText(d.name, room, fs);
        if (!name || d.height < 4) continue;
        const x = right ? d.x + d.width + 6 : d.x - 6;
        const twoLines = d.height >= fs * 2 + 6;
        const cy = d.y + d.height / 2;
        labels.push({
          key: `lbl|${d.index}`,
          x,
          y: twoLines ? cy - fs / 2 - 1 : cy,
          text: name,
          anchor: right ? 'start' : 'end',
          baseline: 'middle',
          tone: 'primary',
          fontWeight: 600,
        });
        if (twoLines && estimateTextWidth(value, fs) <= room)
          labels.push({
            key: `val|${d.index}`,
            x,
            y: cy + fs / 2 + 1,
            text: value,
            anchor: right ? 'start' : 'end',
            baseline: 'middle',
          });
      } else {
        const above = d.layer === 0 && lastLayer > 0;
        const room = d.width + (spec.nodePadding ?? 10) - 4;
        const full = `${d.name} · ${value}`;
        const text = estimateTextWidth(full, fs) <= room ? full : truncateText(d.name, room, fs);
        if (!text) continue;
        labels.push({
          key: `lbl|${d.index}`,
          x: d.x + d.width / 2,
          y: above ? d.y - 4 - fs / 2 : d.y + d.height + 4 + fs / 2,
          text,
          anchor: 'middle',
          baseline: 'middle',
          tone: 'primary',
          fontWeight: 600,
        });
      }
    }
  }

  // ---- Queries -------------------------------------------------------------------------------
  const inPolygon = (xs: Float64Array, ys: Float64Array, x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
      const xi = xs[i] as number;
      const yi = ys[i] as number;
      const xj = xs[j] as number;
      const yj = ys[j] as number;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const tol = 3;
  const hitTest = (x: number, y: number): number => {
    for (const d of nodes) {
      if (!(d.value > 0)) continue;
      if (x >= d.x - tol && x <= d.x + d.width + tol && y >= d.y - tol && y <= d.y + d.height + tol)
        return d.index;
    }
    for (let k = links.length - 1; k >= 0; k--) {
      const l = links[k] as SankeyLink;
      if (inPolygon(l.xs, l.ys, x, y)) return n + k;
    }
    return -1;
  };

  const strong = Math.min(0.85, opacity + 0.3);
  const activeMarks = (p: number): Mark[] => {
    if (p >= n) {
      const l = links[p - n];
      if (!l) return [];
      return [
        bandMark(l, p - n, `active|${linkKey(l)}`, strong),
        nodeMark(nodes[l.source] as SankeyNode, `active|node|${l.source}`),
        nodeMark(nodes[l.target] as SankeyNode, `active|node|${l.target}`),
      ].map((m) => ({ ...m, enter: undefined }) as Mark);
    }
    const d = nodes[p];
    if (!d || !(d.value > 0)) return [];
    const out: Mark[] = [];
    const ends = new Set<number>([d.index]);
    for (const k of [...d.inLinks, ...d.outLinks]) {
      const l = links[k] as SankeyLink;
      out.push(bandMark(l, k, `active|${linkKey(l)}`, strong));
      ends.add(l.source).add(l.target);
    }
    for (const e of ends) out.push(nodeMark(nodes[e] as SankeyNode, `active|node|${e}`));
    return out.map((m) => ({ ...m, enter: undefined }) as Mark);
  };

  const anchor = (p: number) => {
    if (p >= n) {
      const l = links[p - n];
      if (!l) return { x: plot.x, y: plot.y };
      const mid = SAMPLES >> 1;
      const back = 2 * SAMPLES + 1 - mid;
      return {
        x: ((l.xs[mid] as number) + (l.xs[back] as number)) / 2,
        y: ((l.ys[mid] as number) + (l.ys[back] as number)) / 2,
      };
    }
    const d = nodes[p];
    if (!d) return { x: plot.x, y: plot.y };
    return vertical
      ? { x: d.x + d.width / 2, y: d.y + d.height }
      : { x: d.x + d.width, y: d.y + d.height / 2 };
  };

  const across = (d: SankeyNode) => (vertical ? d.x + d.width / 2 : d.y + d.height / 2);
  const neighbor = (i: number, direction: 'nextLayer' | 'prevLayer' | 'next' | 'prev') => {
    const d = nodes[i];
    if (!d || d.layer < 0) return layout.layers[0]?.[0] ?? -1;
    const col = layout.layers[d.layer] as number[];
    if (direction === 'next' || direction === 'prev') {
      const k = col.indexOf(i) + (direction === 'next' ? 1 : -1);
      return col[k] ?? i;
    }
    const other = layout.layers[d.layer + (direction === 'nextLayer' ? 1 : -1)];
    if (!other?.length) return i;
    const c = across(d);
    let best = other[0] as number;
    for (const j of other)
      if (
        Math.abs(across(nodes[j] as SankeyNode) - c) <
        Math.abs(across(nodes[best] as SankeyNode) - c)
      )
        best = j;
    return best;
  };

  return {
    nodes,
    links,
    cycles: layout.cycles,
    layers: layout.layers,
    plot,
    marks,
    labels,
    hitTest,
    activeMarks,
    anchor,
    neighbor,
  };
}
