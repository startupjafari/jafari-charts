import { formatAuto } from '@startupjafari/charts-core';
import { buildTreeModel, type TreeModel } from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView } from '../../components/ChartView';
import { useControllableState } from '../../hooks/useControllableState';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import type { ActiveItem, ChartAdapter, SeriesInfo } from '../../providers/ChartContext';
import { useSingleSeriesMessages } from '../heatmap/shared';
import { fromNodes, type TreemapDatum, type TreemapItem } from '../treemap/hierarchy';

/** A node of tree data: a name, optional value and children. */
export interface TreeDatum {
  name: string;
  /** Optional value (shown in tooltips and the data table; parents sum their leaves). */
  value?: number | null;
  children?: readonly TreeDatum[];
}

/** Payload of hover and click callbacks of a tree. */
export interface TreeItemEvent {
  /** The source node. */
  datum: TreeDatum | null;
  /** Node key: names below the root joined by `/` (`''` for the root). */
  key: string;
  name: string;
  /** Names from the root down to this node. */
  path: string[];
  /** 0 = root. */
  depth: number;
  /** Own value or the sum of the leaves below; null without values. */
  value: number | null;
  /** True for a node without children in the data. */
  leaf: boolean;
  /** True when the node's children are hidden. */
  collapsed: boolean;
}

/** Props of `TreeChart`. */
export interface TreeChartProps extends BaseChartProps {
  /** A root node, or a list of top-level nodes (drawn under an unnamed root). */
  data: TreeDatum | readonly TreeDatum[];
  /** `horizontal` (root on the left, default), `vertical` (root on top) or `radial`. */
  orientation?: 'horizontal' | 'vertical' | 'radial';
  /** Link shape: `curved` (default), `straight` or `step` (elbows). */
  link?: 'curved' | 'straight' | 'step';
  /** Node colour (default: the first palette colour). */
  color?: string;
  /** Node radius, px (default 4.5). */
  nodeRadius?: number;
  /** Node names (default true). Parents on the left of horizontal trees, leaves on the right. */
  labels?: boolean;
  /** Formats values in tooltips and the data table. */
  valueFormatter?: (value: number) => string;
  /** Tooltip of the active node: `false` hides it. */
  tooltip?: boolean | TooltipOptions;
  /** Click (or Enter on) a parent to collapse or expand it (default true). */
  collapsible?: boolean;
  /**
   * Controlled collapsed nodes, by key: names below the root joined by `/` (`'CTO/Web'`;
   * siblings with equal names are `name#1`, `name#2`…; `''` is the root).
   */
  collapsed?: readonly string[];
  /** Initially collapsed nodes when `collapsed` is not controlled. */
  defaultCollapsed?: readonly string[];
  /** Nodes at this depth and deeper start collapsed (root = 0), unless `defaultCollapsed` is set. */
  defaultCollapsedDepth?: number;
  /** Called with the new list when a node is collapsed or expanded. */
  onCollapsedChange?: (keys: string[]) => void;
  /** Called when the active node changes; `null` when the pointer leaves. */
  onHover?: (event: TreeItemEvent | null) => void;
  /** Called on a click, tap or Enter on a node (also when it toggles). */
  onClick?: (event: TreeItemEvent) => void;
}

type Item = TreemapItem<TreemapDatum>;
type Model = TreeModel<Item>;

/** Keys of nodes at `depth` and deeper that have children (for `defaultCollapsedDepth`). */
function keysAtDepth(tree: Item, depth: number): string[] {
  const out: string[] = [];
  const visit = (n: Item, key: string, d: number) => {
    const kids = n.children ?? [];
    if (!kids.length) return;
    if (d >= depth) out.push(key);
    const seen = new Map<string, number>();
    for (const c of kids) {
      const k = seen.get(c.name) ?? 0;
      seen.set(c.name, k + 1);
      const own = k ? `${c.name}#${k}` : c.name;
      visit(c, key ? `${key}/${own}` : own, d + 1);
    }
  };
  visit(tree, '', 0);
  return out;
}

/**
 * Tree: a hierarchy as a tidy node-link diagram (Reingold–Tilford), horizontal, vertical
 * or radial. Parents collapse and expand on click; the layout animates between states.
 */
export function TreeChart(props: TreeChartProps): ReactElement {
  const root = useChartRoot(props, { height: 380 });
  const messages = useSingleSeriesMessages(root.messages);
  const { valueFormatter } = props;
  const tree = useMemo<Item>(
    () => fromNodes(props.data as TreemapDatum | readonly TreemapDatum[]),
    [props.data],
  );
  const [initialCollapsed] = useState<readonly string[]>(
    () =>
      props.defaultCollapsed ??
      (props.defaultCollapsedDepth !== undefined
        ? keysAtDepth(tree, props.defaultCollapsedDepth)
        : []),
  );
  const [collapsedList, setCollapsed] = useControllableState<readonly string[]>(
    props.collapsed,
    initialCollapsed,
    props.onCollapsedChange as ((keys: readonly string[]) => void) | undefined,
  );
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);
  const color = props.color ?? seriesColor(0);
  const orientation = props.orientation ?? 'horizontal';

  const fmtValue = useCallback(
    (v: number) => (valueFormatter ? valueFormatter(v) : formatAuto(v, root.locale)),
    [valueFormatter, root.locale],
  );

  const model: Model = useMemo(
    () =>
      buildTreeModel<Item>({
        width: root.width,
        height: root.height,
        data: tree,
        collapsed,
        orientation,
        ...(props.link ? { link: props.link } : {}),
        color,
        ...(props.nodeRadius !== undefined ? { nodeRadius: props.nodeRadius } : {}),
        labels: props.labels !== false,
      }),
    [
      root.width,
      root.height,
      tree,
      collapsed,
      orientation,
      props.link,
      color,
      props.nodeRadius,
      props.labels,
    ],
  );

  const event = (a: ActiveItem | null): TreeItemEvent | null => {
    const d = a ? model.nodes[a.position] : undefined;
    if (!d) return null;
    return {
      datum: d.node.data.source,
      key: d.key,
      name: d.name,
      path: d.path.filter((p, i) => i > 0 || p !== ''),
      depth: d.depth,
      value: Number.isFinite(d.value) ? d.value : null,
      leaf: d.childCount === 0,
      collapsed: d.collapsed,
    };
  };

  const adapter = useMemo<ChartAdapter>(() => {
    const item = (p: number): ActiveItem | null => {
      const d = model.nodes[p];
      if (!d) return null;
      return { position: p, series: 0, x: d.x, y: d.y };
    };
    // Arrow keys follow the drawing: towards the leaves, back to the root, along a level.
    const deeper = orientation === 'vertical' ? 'down' : 'next';
    const shallower = orientation === 'vertical' ? 'up' : 'prev';
    return {
      marks: model.marks,
      hitTest: (x, y) => item(model.hitTest(x, y)),
      tooltip: (a) => {
        const d = model.nodes[a.position];
        if (!d) return null;
        const names = d.path.filter((p, i) => i > 0 || p !== '');
        return {
          title: names.slice(0, -1).join(' › '),
          rows: [
            {
              key: d.key,
              label: d.name,
              value: Number.isFinite(d.value) ? fmtValue(d.value) : '',
              color,
              kind: 'point',
              symbol: 'circle',
            },
          ],
          ...(d.collapsed
            ? { footer: `${messages.collapsed ?? 'collapsed'} · ${d.childCount}` }
            : {}),
        };
      },
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => {
        if (!model.nodes.length) return null;
        const cur = a?.position ?? -1;
        if (key === 'first' || cur < 0) return item(key === 'last' ? model.nodes.length - 1 : 0);
        if (key === 'last') return item(model.nodes.length - 1);
        if (key === deeper) return item(model.neighbor(cur, 'child'));
        if (key === shallower) return item(model.neighbor(cur, 'parent'));
        const forward = orientation === 'vertical' ? key === 'next' : key === 'down';
        return item(model.neighbor(cur, forward ? 'next' : 'prev'));
      },
      itemAt: (p) => item(p),
      pointCount: model.nodes.length,
    };
  }, [model, orientation, fmtValue, color, messages.collapsed]);

  const series = useMemo<SeriesInfo[]>(() => [], []);
  const table = useMemo<DataTable>(
    () => ({
      columns: model.hasValues ? [messages.category, messages.value] : [messages.category],
      rows: model.rows.map((r) => {
        const name = r.path.filter((p, i) => i > 0 || p !== '').join(' › ');
        return model.hasValues ? [name, fmtValue(r.value)] : [name];
      }),
    }),
    [model, fmtValue, messages.category, messages.value],
  );

  const collapsible = props.collapsible !== false;
  const onItemClick = (a: ActiveItem) => {
    const e = event(a);
    if (e) props.onClick?.(e);
    const d = model.nodes[a.position];
    if (!collapsible || !d || d.childCount === 0) return;
    const willCollapse = !collapsed.has(d.key);
    setCollapsed(
      willCollapse ? [...collapsedList, d.key] : collapsedList.filter((k) => k !== d.key),
    );
    root.store.setState({
      announcement: `${d.name}: ${
        willCollapse ? (messages.collapsed ?? 'collapsed') : (messages.expanded ?? 'expanded')
      }`,
    });
  };

  const tooltipOpts =
    props.tooltip === false
      ? false
      : props.tooltip === true || props.tooltip === undefined
        ? {}
        : props.tooltip;

  return (
    <ChartView
      root={{ ...root, messages }}
      base={props}
      kind="Tree chart"
      adapter={adapter}
      frame={null}
      plot={model.plot}
      series={series}
      toggleSeries={noop}
      labels={model.labels}
      empty={model.nodes.length === 0 || (model.nodes.length === 1 && !model.nodes[0]?.name)}
      tooltip={tooltipOpts}
      legend={false}
      table={table}
      clip={false}
      onActiveChange={(a) => props.onHover?.(event(a))}
      onItemClick={onItemClick}
    />
  );
}

function noop() {}
