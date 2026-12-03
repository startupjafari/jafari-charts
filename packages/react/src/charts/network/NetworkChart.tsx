import { formatAuto, toLabel, toNumber } from '@startupjafari/charts-core';
import {
  buildNetworkModel,
  forceLayout,
  type NetworkModel,
  type ViewWindow,
} from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, useRef, useState, type ReactElement } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import type { LegendOptions } from '../../components/ChartLegend';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView, type SurfaceHandlers } from '../../components/ChartView';
import { useControllableState } from '../../hooks/useControllableState';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import { useZoomGestures, type ZoomAxis } from '../../internal/useZoomGestures';
import { viewAxis } from '../../internal/viewAxis';
import type {
  ActiveItem,
  ChartAdapter,
  SeriesInfo,
  TooltipRow,
} from '../../providers/ChartContext';

/** A node of a network. */
export interface NetworkNodeDatum {
  /** Id used by the links. */
  id: string | number;
  /** Display name (default: the id). */
  name?: string;
  /** Group: one colour and legend entry per group. */
  group?: string;
  /** Size value: node areas are proportional to it (with `nodeSize` as a range). */
  value?: number | null;
}

/** A link of a network (undirected). */
export interface NetworkLinkDatum {
  source: string | number;
  target: string | number;
  /** Strength: thicker lines and a stiffer spring (default 1). */
  value?: number | null;
}

/** Payload of hover and click callbacks of a network. */
export interface NetworkItemEvent<N, L> {
  type: 'node' | 'link';
  /** The node row, or the link row. */
  datum: N | L;
  /** Node id, or the link's source id. */
  id: string;
  name: string;
  /** Number of links of a node; the link's value for a link. */
  value: number;
}

/** Props of `NetworkChart`. */
export interface NetworkChartProps<
  N extends NetworkNodeDatum = NetworkNodeDatum,
  L extends NetworkLinkDatum = NetworkLinkDatum,
> extends BaseChartProps {
  nodes: readonly N[];
  links: readonly L[];
  /** Colours of the groups, by first appearance (default: the theme palette). */
  colors?: readonly string[];
  /** Node radius, px: a number, or `[min, max]` scaled by `value` (default 6, or [4, 16]). */
  nodeSize?: number | readonly [number, number];
  /** Link width, px: a number, or `[min, max]` scaled by `value` (default 1, or [1, 4]). */
  linkWidth?: number | readonly [number, number];
  /** Layout steps (default 300). The work is bounded by it, whatever the graph. */
  iterations?: number;
  /** Layout seed: the same data and seed always give the same picture (default 1). */
  seed?: number;
  /** Rest length of the links, layout units (default 30). */
  linkDistance?: number;
  /** Repulsion between nodes (default 30). */
  charge?: number;
  /** Drag nodes to move them; dropped nodes stay pinned and the graph settles (default true). */
  draggable?: boolean;
  /**
   * Zoom and pan: Ctrl/⌘ + wheel or pinch zooms, drag pans a zoomed view, `+`/`-`/`0` on the
   * keyboard. `{ wheel: true }` zooms with a plain wheel. Default true.
   */
  zoom?: boolean | { wheel?: boolean | 'ctrl' };
  /** Node names: `auto` (when at most 40 nodes are on screen, default), `true` or `false`. */
  labels?: boolean | 'auto';
  /** Groups; clicking one hides its nodes. Default: shown for 2–12 groups. */
  legend?: boolean | LegendOptions;
  /** Formats node values in tooltips and the data table. */
  valueFormatter?: (value: number) => string;
  /** Tooltip of the active node or link: `false` hides it. */
  tooltip?: boolean | TooltipOptions;
  /** Controlled hidden groups (names); the legend toggles them. */
  hiddenSeries?: readonly string[];
  defaultHiddenSeries?: readonly string[];
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** Called when the active node or link changes; `null` when the pointer leaves. */
  onHover?: (event: NetworkItemEvent<N, L> | null) => void;
  /** Called on a click, tap or Enter on a node or link (not after a drag). */
  onClick?: (event: NetworkItemEvent<N, L>) => void;
}

/** Linear map of `values` into `[lo, hi]` by sqrt (areas) or linearly; NaN → the low end. */
function scaleRange(values: readonly number[], range: readonly [number, number], sqrt: boolean) {
  const f = (v: number) => (sqrt ? Math.sqrt(Math.max(0, v)) : v);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const v of values)
    if (Number.isFinite(v)) {
      lo = Math.min(lo, f(v));
      hi = Math.max(hi, f(v));
    }
  return values.map((v) => {
    if (!Number.isFinite(v) || !(hi > lo))
      return Number.isFinite(v) && hi === lo ? (range[0] + range[1]) / 2 : range[0];
    return range[0] + ((f(v) - lo) / (hi - lo)) * (range[1] - range[0]);
  });
}

interface Positions {
  /** Layout the positions belong to (a new layout drops them). */
  base: { x: Float64Array; y: Float64Array };
  x: Float64Array;
  y: Float64Array;
  /** Pinned (dragged) nodes, NaN = free. */
  fx: Float64Array;
  fy: Float64Array;
  /** Bumped when the graph settles after a drop (the change animates). */
  version: number;
}

/**
 * Network graph: nodes and links placed by a deterministic force layout. Drag nodes to
 * rearrange them, zoom and pan to explore; groups get colours and a legend.
 */
export function NetworkChart<
  N extends NetworkNodeDatum = NetworkNodeDatum,
  L extends NetworkLinkDatum = NetworkLinkDatum,
>(props: NetworkChartProps<N, L>): ReactElement {
  const root = useChartRoot(props, { height: 420 });
  const { nodes: nodeRows, links: linkRows, valueFormatter } = props;

  // ---- Graph ----------------------------------------------------------------------------------
  const graph = useMemo(() => {
    const index = new Map<string, number>();
    nodeRows.forEach((d, i) => {
      const id = toLabel(d.id);
      if (!index.has(id)) index.set(id, i);
    });
    const groupNames: string[] = [];
    const groupOf = new Map<string, number>();
    const groups = nodeRows.map((d) => {
      const g = d.group === undefined || d.group === null ? '' : toLabel(d.group);
      let k = groupOf.get(g);
      if (k === undefined) {
        k = groupNames.length;
        groupOf.set(g, k);
        groupNames.push(g);
      }
      return k;
    });
    const links: { source: number; target: number; value: number; row: number }[] = [];
    linkRows.forEach((l, row) => {
      const s = index.get(toLabel(l.source));
      const t = index.get(toLabel(l.target));
      if (s === undefined || t === undefined || s === t) return;
      links.push({ source: s, target: t, value: toNumber(l.value ?? 1), row });
    });
    return {
      ids: nodeRows.map((d) => toLabel(d.id)),
      names: nodeRows.map((d) => (d.name !== undefined ? d.name : toLabel(d.id))),
      groups,
      groupNames,
      links,
    };
  }, [nodeRows, linkRows]);

  const radii = useMemo(() => {
    const size = props.nodeSize;
    if (typeof size === 'number') return graph.ids.map(() => size);
    const values = nodeRows.map((d) => toNumber(d.value));
    if (!values.some(Number.isFinite))
      return graph.ids.map(() => (size ? (size[0] + size[1]) / 2 : 6));
    return scaleRange(values, size ?? [4, 16], true);
  }, [graph, nodeRows, props.nodeSize]);
  const linkWidths = useMemo(() => {
    const w = props.linkWidth;
    const out = new Float64Array(linkRows.length).fill(typeof w === 'number' ? w : 1);
    if (typeof w === 'number') return out;
    const values = graph.links.map((l) => l.value);
    if (!values.some((v, i) => i > 0 && v !== values[0])) return out;
    // Quantised to half pixels so links batch into few paths.
    const widths = scaleRange(values, w ?? [1, 4], false);
    graph.links.forEach((l, k) => (out[l.row] = Math.round((widths[k] as number) * 2) / 2));
    return out;
  }, [graph, linkRows.length, props.linkWidth]);

  // ---- Layout (deterministic; recomputed only when the graph or the forces change) --------
  const layout = useMemo(() => {
    const valid = graph.links.filter((l) => Number.isFinite(l.value) && l.value > 0);
    const max = valid.reduce((m, l) => Math.max(m, l.value), 0) || 1;
    return forceLayout(
      graph.ids.length,
      valid.map((l) => ({
        source: l.source,
        target: l.target,
        weight: 0.5 + (0.5 * l.value) / max,
      })),
      {
        ...(props.iterations !== undefined ? { iterations: props.iterations } : {}),
        ...(props.seed !== undefined ? { seed: props.seed } : {}),
        ...(props.linkDistance !== undefined ? { linkDistance: props.linkDistance } : {}),
        ...(props.charge !== undefined ? { charge: props.charge } : {}),
        radii: Float64Array.from(radii, (r) => r + 2),
      },
    );
  }, [graph, radii, props.iterations, props.seed, props.linkDistance, props.charge]);
  const extent = useMemo(() => {
    let x0 = Number.POSITIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < layout.x.length; i++) {
      const r = radii[i] ?? 6;
      x0 = Math.min(x0, (layout.x[i] as number) - r);
      y0 = Math.min(y0, (layout.y[i] as number) - r);
      x1 = Math.max(x1, (layout.x[i] as number) + r);
      y1 = Math.max(y1, (layout.y[i] as number) + r);
    }
    return Number.isFinite(x0) ? ([x0, y0, x1, y1] as const) : ([-1, -1, 1, 1] as const);
  }, [layout, radii]);

  const [positions, setPositions] = useState<Positions | null>(null);
  const current = positions && positions.base === layout ? positions : null;
  const xs = current ? current.x : layout.x;
  const ys = current ? current.y : layout.y;

  // ---- Groups, legend, zoom view ----------------------------------------------------------
  const colors = useMemo(
    () => graph.groupNames.map((_, i) => props.colors?.[i] ?? seriesColor(i)),
    [graph, props.colors],
  );
  const [hiddenList, setHidden] = useControllableState<readonly string[]>(
    props.hiddenSeries,
    props.defaultHiddenSeries ?? [],
    props.onHiddenSeriesChange as ((h: readonly string[]) => void) | undefined,
  );
  const hidden = useMemo(() => {
    const out = new Set<number>();
    graph.groupNames.forEach((g, i) => hiddenList.includes(g) && out.add(i));
    return out;
  }, [graph, hiddenList]);
  const toggleSeries = useCallback(
    (id: string) =>
      setHidden(hiddenList.includes(id) ? hiddenList.filter((h) => h !== id) : [...hiddenList, id]),
    [hiddenList, setHidden],
  );
  const [view, setView] = useState<ViewWindow | null>(null);

  const model: NetworkModel = useMemo(
    () =>
      buildNetworkModel({
        width: root.width,
        height: root.height,
        x: xs,
        y: ys,
        extent,
        names: graph.names,
        groups: graph.groups,
        colors,
        radii,
        links: graph.links.map((l) => ({ source: l.source, target: l.target })),
        linkWidths: graph.links.map((l) => linkWidths[l.row] ?? 1),
        hidden,
        view,
        labels: props.labels ?? 'auto',
      }),
    [
      root.width,
      root.height,
      xs,
      ys,
      extent,
      graph,
      colors,
      radii,
      linkWidths,
      hidden,
      view,
      props.labels,
    ],
  );

  const fmtValue = useCallback(
    (v: number) => (valueFormatter ? valueFormatter(v) : formatAuto(v, root.locale)),
    [valueFormatter, root.locale],
  );
  const n = graph.ids.length;
  const connections = root.messages.connections ?? 'Connections';

  const event = (a: ActiveItem | null): NetworkItemEvent<N, L> | null => {
    if (!a) return null;
    if (a.position >= n) {
      const l = model.links[a.position - n];
      const g = l ? graph.links[l.input] : undefined;
      if (!l || !g) return null;
      return {
        type: 'link',
        datum: linkRows[g.row] as L,
        id: graph.ids[l.source] as string,
        name: `${graph.names[l.source]} – ${graph.names[l.target]}`,
        value: Number.isFinite(g.value) ? g.value : 1,
      };
    }
    const d = model.nodes[a.position];
    if (!d) return null;
    return {
      type: 'node',
      datum: nodeRows[d.index] as N,
      id: graph.ids[d.index] as string,
      name: d.name,
      value: d.degree,
    };
  };

  const adapter = useMemo<ChartAdapter>(() => {
    const item = (p: number): ActiveItem | null => {
      if (p < 0) return null;
      if (p < n && !model.nodes[p]?.visible) return null;
      if (p >= n && !model.links[p - n]) return null;
      const a = model.anchor(p);
      const series =
        p < n
          ? (model.nodes[p]?.group ?? 0)
          : (model.nodes[model.links[p - n]?.source ?? 0]?.group ?? 0);
      return { position: p, series, x: a.x, y: a.y };
    };
    const visible = model.nodes.filter((d) => d.visible).map((d) => d.index);
    return {
      marks: model.marks,
      hitTest: (x, y) => item(model.hitTest(x, y)),
      tooltip: (a) => {
        if (a.position >= n) {
          const l = model.links[a.position - n];
          const g = l ? graph.links[l.input] : undefined;
          if (!l || !g) return null;
          const s = model.nodes[l.source];
          return {
            title: `${graph.names[l.source]} – ${graph.names[l.target]}`,
            rows: Number.isFinite(g.value)
              ? [
                  {
                    key: 'v',
                    label: root.messages.value,
                    value: fmtValue(g.value),
                    color: s?.color ?? 'currentColor',
                    kind: 'line',
                  },
                ]
              : [],
          };
        }
        const d = model.nodes[a.position];
        if (!d) return null;
        const rows: TooltipRow[] = [
          {
            key: 'links',
            label: connections,
            value: String(d.degree),
            color: d.color,
            kind: 'point',
            symbol: 'circle',
          },
        ];
        const v = toNumber(nodeRows[d.index]?.value);
        if (Number.isFinite(v))
          rows.push({
            key: 'value',
            label: root.messages.value,
            value: fmtValue(v),
            color: d.color,
            kind: 'point',
            symbol: 'circle',
          });
        return { title: [graph.groupNames[d.group], d.name].filter(Boolean).join(' › '), rows };
      },
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => {
        if (!visible.length) return null;
        const cur = a && a.position < n ? visible.indexOf(a.position) : -1;
        if (key === 'first' || (cur < 0 && key !== 'last' && key !== 'prev'))
          return item(visible[0] as number);
        if (key === 'last' || cur < 0) return item(visible.at(-1) as number);
        // Arrows move to the nearest node in their direction.
        const dir = key === 'next' ? 'right' : key === 'prev' ? 'left' : key;
        const next = model.neighbor(visible[cur] as number, dir);
        return next >= 0 ? item(next) : a;
      },
      itemAt: (p) => item(p),
      pointCount: visible.length,
    };
  }, [model, n, graph, nodeRows, fmtValue, root.messages, connections]);

  const series = useMemo<SeriesInfo[]>(
    () =>
      graph.groupNames.map((g, i) => ({
        id: g,
        label: g,
        color: colors[i] ?? 'currentColor',
        kind: 'point',
        symbol: 'circle',
        visible: !hidden.has(i),
      })),
    [graph, colors, hidden],
  );
  const hasValues = nodeRows.some((d) => Number.isFinite(toNumber(d.value)));
  const hasGroups = graph.groupNames.some((g) => g !== '');
  const table = useMemo<DataTable>(
    () => ({
      columns: [
        root.messages.category,
        ...(hasGroups ? [root.messages.series] : []),
        connections,
        ...(hasValues ? [root.messages.value] : []),
      ],
      rows: model.nodes
        .filter((d) => d.visible)
        .map((d) => [
          d.name,
          ...(hasGroups ? [graph.groupNames[d.group] ?? ''] : []),
          String(d.degree),
          ...(hasValues ? [fmtValue(toNumber(nodeRows[d.index]?.value))] : []),
        ]),
    }),
    [model, graph, nodeRows, hasGroups, hasValues, fmtValue, root.messages, connections],
  );

  // ---- Zoom, pan and dragging ---------------------------------------------------------------
  const plot = model.plot;
  const zoomOn = props.zoom !== false && n > 0;
  const axes: ZoomAxis[] = zoomOn
    ? (['x', 'y'] as const).map((dim) => viewAxis(dim, plot, view, setView))
    : [];
  const gestures = useZoomGestures({
    root,
    plot,
    axes,
    zoom: zoomOn ? (typeof props.zoom === 'object' ? props.zoom : {}) : null,
    brush: null,
  });

  const drag = useRef<{
    node: number;
    pointer: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  const justDragged = useRef(false);
  const draggable = props.draggable !== false;
  const moveNode = (node: number, x: number, y: number, settle: boolean) => {
    const p = model.toLayout(x, y);
    setPositions((prev) => {
      const base = prev && prev.base === layout ? prev : null;
      const nx = Float64Array.from(base ? base.x : layout.x);
      const ny = Float64Array.from(base ? base.y : layout.y);
      const fx = base ? Float64Array.from(base.fx) : new Float64Array(nx.length).fill(Number.NaN);
      const fy = base ? Float64Array.from(base.fy) : new Float64Array(nx.length).fill(Number.NaN);
      nx[node] = p.x;
      ny[node] = p.y;
      fx[node] = p.x;
      fy[node] = p.y;
      if (!settle) return { base: layout, x: nx, y: ny, fx, fy, version: base?.version ?? 0 };
      // A short, cool run lets the neighbours follow the dropped node.
      const valid = graph.links.filter((l) => Number.isFinite(l.value) && l.value > 0);
      const settled = forceLayout(nx.length, valid, {
        x: nx,
        y: ny,
        fx,
        fy,
        alpha: 0.25,
        iterations: 60,
        ...(props.linkDistance !== undefined ? { linkDistance: props.linkDistance } : {}),
        ...(props.charge !== undefined ? { charge: props.charge } : {}),
        radii: Float64Array.from(radii, (r) => r + 2),
        gravity: 0,
      });
      return {
        base: layout,
        x: settled.x,
        y: settled.y,
        fx,
        fy,
        version: (base?.version ?? 0) + 1,
      };
    });
  };
  const z = gestures.handlers;
  const handlers: SurfaceHandlers = {
    ...z,
    zoomable: true,
    onPointerDown: (e, x, y) => {
      if (draggable && (e.pointerType !== 'mouse' || e.button === 0) && !drag.current) {
        const hit = model.hitNode(x, y);
        const d = model.nodes[hit];
        if (d) {
          drag.current = {
            node: hit,
            pointer: e.pointerId,
            dx: d.x - x,
            dy: d.y - y,
            moved: false,
          };
          (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
          return true;
        }
      }
      return z?.onPointerDown?.(e, x, y);
    },
    onPointerMove: (e, x, y) => {
      const d = drag.current;
      if (d && d.pointer === e.pointerId) {
        d.moved = true;
        moveNode(d.node, x + d.dx, y + d.dy, false);
        root.store.setState({ active: null, source: null });
        return true;
      }
      return z?.onPointerMove?.(e, x, y);
    },
    onPointerUp: (e, x, y) => {
      const d = drag.current;
      if (d && d.pointer === e.pointerId) {
        drag.current = null;
        if (d.moved) {
          justDragged.current = true;
          moveNode(d.node, x + d.dx, y + d.dy, true);
        }
      }
      z?.onPointerUp?.(e, x, y);
    },
  };

  const tooltipOpts =
    props.tooltip === false
      ? false
      : props.tooltip === true || props.tooltip === undefined
        ? {}
        : props.tooltip;
  const shownGroups = graph.groupNames.length;
  const legendOpts =
    props.legend === false
      ? false
      : props.legend === true
        ? {}
        : props.legend === undefined
          ? hasGroups && shownGroups >= 2 && shownGroups <= 12
            ? {}
            : false
          : props.legend;

  return (
    <ChartView
      root={root}
      base={props}
      kind="Network chart"
      adapter={adapter}
      frame={null}
      plot={plot}
      series={series}
      toggleSeries={toggleSeries}
      labels={model.labels}
      empty={n === 0}
      tooltip={tooltipOpts}
      legend={legendOpts}
      table={table}
      dimOnActive
      clip
      // Zoom, pan and drags draw at once; data changes and the settle after a drop morph.
      morphKey={`${layout.x.length}:${current?.version ?? 0}:${hiddenList.join('|')}:${nodeRows.length}:${linkRows.length}:${layoutKey(layout)}`}
      surfaceHandlers={handlers}
      controls={gestures.controls}
      onActiveChange={(a) => props.onHover?.(event(a))}
      onItemClick={(a) => {
        if (justDragged.current) {
          justDragged.current = false;
          return;
        }
        const e = event(a);
        if (e) props.onClick?.(e);
      }}
    />
  );
}

const layoutIds = new WeakMap<object, number>();
let nextLayoutId = 0;
/** A stable id per layout result (so a new layout morphs, a drag does not). */
function layoutKey(layout: object): number {
  let id = layoutIds.get(layout);
  if (id === undefined) layoutIds.set(layout, (id = ++nextLayoutId));
  return id;
}
