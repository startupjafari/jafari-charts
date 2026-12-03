import {
  access,
  formatAuto,
  formatPercent,
  toLabel,
  toNumber,
  type KeysMatching,
  type NumericKey,
} from '@startupjafari/charts-core';
import { buildSankeyModel, type SankeyModel } from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, type ReactElement } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView } from '../../components/ChartView';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import type {
  ActiveItem,
  ChartAdapter,
  SeriesInfo,
  TooltipRow,
} from '../../providers/ChartContext';
import { useSingleSeriesMessages } from '../heatmap/shared';

/** A node of a sankey diagram (optional: nodes are also read from the links). */
export interface SankeyNodeDatum {
  /** Id used by the links' `source` and `target`. */
  id: string | number;
  /** Display name (default: the id). */
  name?: string;
  /** CSS colour of the node (default: the palette, by node order). */
  color?: string;
}

/** A flow of a sankey diagram (the default shape of `data` rows). */
export interface SankeyLinkDatum {
  source: string | number;
  target: string | number;
  value: number;
}

/** Payload of hover and click callbacks of a sankey diagram. */
export interface SankeyItemEvent<T> {
  /** `node` or `link` (a flow). */
  type: 'node' | 'link';
  /** Node id, or the link's source id. */
  id: string;
  /** Node name, or "source → target". */
  name: string;
  /** Node throughput (larger of in and out), or the flow's value. */
  value: number;
  /** The link row (links only). */
  datum: T | null;
  /** Ids at both ends (links only). */
  source?: string;
  target?: string;
}

/** Props of `SankeyChart`. */
export interface SankeyChartProps<T extends object = SankeyLinkDatum> extends BaseChartProps {
  /** One row per flow. */
  data: readonly T[];
  /** Field with the id of the node a flow leaves (default `source`). */
  sourceKey?: KeysMatching<T, string | number>;
  /** Field with the id of the node a flow enters (default `target`). */
  targetKey?: KeysMatching<T, string | number>;
  /** Field with the flow's value (default `value`). */
  valueKey?: NumericKey<T>;
  /** Node names, colours and order (nodes are otherwise read from the flows, in order). */
  nodes?: readonly SankeyNodeDatum[];
  /** Node colours by node order (default: the theme palette). */
  colors?: readonly string[];
  /** Flow direction: `horizontal` (left to right, default) or `vertical` (top to bottom). */
  orientation?: 'horizontal' | 'vertical';
  /** Node thickness along the flow, px (default 12). */
  nodeWidth?: number;
  /** Gap between nodes of a column, px (default 10). */
  nodePadding?: number;
  /** Column of nodes without inputs or outputs: `justify` (default), `left`, `right`, `center`. */
  align?: 'justify' | 'left' | 'right' | 'center';
  /** Relaxation passes of the node placement (default 6). */
  iterations?: number;
  /** Flow colour: the `source` node's (default), the `target` node's, a `gradient`, or a CSS colour. */
  linkColor?: 'source' | 'target' | 'gradient' | (string & {});
  /** Fill opacity of the flows (default 0.4). */
  linkOpacity?: number;
  /** Node names (and values where they fit) next to the nodes (default true). */
  labels?: boolean;
  /** Formats values in labels, tooltips and the data table. */
  valueFormatter?: (value: number) => string;
  /** Tooltip of the active node or flow: `false` hides it. */
  tooltip?: boolean | TooltipOptions;
  /** Called when the active node or flow changes; `null` when the pointer leaves. */
  onHover?: (event: SankeyItemEvent<T> | null) => void;
  /** Called on a click, tap or Enter on a node or flow. */
  onClick?: (event: SankeyItemEvent<T>) => void;
}

function sharePercent(share: number, locale: string): string {
  return share > 0 && share < 0.001
    ? `<${formatPercent(0.001, locale, 1)}`
    : formatPercent(share, locale, share < 0.1 ? 1 : 0);
}

/**
 * Sankey diagram: flows between nodes as bands whose breadth is proportional to the value.
 * Columns follow the longest path; flows that would close a cycle are left out.
 */
export function SankeyChart<T extends object = SankeyLinkDatum>(
  props: SankeyChartProps<T>,
): ReactElement {
  const root = useChartRoot(props, { height: 360 });
  const messages = useSingleSeriesMessages(root.messages);
  const sourceKey = (props.sourceKey ?? 'source') as keyof T & string;
  const targetKey = (props.targetKey ?? 'target') as keyof T & string;
  const valueKey = (props.valueKey ?? 'value') as keyof T & string;
  const { data, nodes: nodeList, valueFormatter } = props;

  // Nodes: declared ones first (their order), then new ids in flow order.
  const graph = useMemo(() => {
    const ids: string[] = [];
    const index = new Map<string, number>();
    const names: string[] = [];
    const custom: (string | undefined)[] = [];
    const add = (id: string, name?: string, color?: string) => {
      let i = index.get(id);
      if (i === undefined) {
        i = ids.length;
        index.set(id, i);
        ids.push(id);
        names.push(name ?? id);
        custom.push(color);
      }
      return i;
    };
    for (const n of nodeList ?? []) add(toLabel(n.id), n.name, n.color);
    const links = data.map((row, i) => ({
      source: add(toLabel(access(row, sourceKey, i))),
      target: add(toLabel(access(row, targetKey, i))),
      value: toNumber(access(row, valueKey, i)),
    }));
    return { ids, names, custom, links };
  }, [data, nodeList, sourceKey, targetKey, valueKey]);
  const colors = useMemo(
    () => graph.ids.map((_, i) => graph.custom[i] ?? props.colors?.[i] ?? seriesColor(i)),
    [graph, props.colors],
  );

  const fmtValue = useCallback(
    (v: number) => (valueFormatter ? valueFormatter(v) : formatAuto(v, root.locale)),
    [valueFormatter, root.locale],
  );

  const model: SankeyModel = useMemo(
    () =>
      buildSankeyModel({
        width: root.width,
        height: root.height,
        names: graph.names,
        colors,
        links: graph.links,
        ...(props.orientation ? { orientation: props.orientation } : {}),
        ...(props.nodeWidth !== undefined ? { nodeWidth: props.nodeWidth } : {}),
        ...(props.nodePadding !== undefined ? { nodePadding: props.nodePadding } : {}),
        ...(props.align ? { align: props.align } : {}),
        ...(props.iterations !== undefined ? { iterations: props.iterations } : {}),
        ...(props.linkColor ? { linkColor: props.linkColor } : {}),
        ...(props.linkOpacity !== undefined ? { linkOpacity: props.linkOpacity } : {}),
        labels: props.labels !== false,
        locale: root.locale,
        formatValue: fmtValue,
      }),
    [
      root.width,
      root.height,
      root.locale,
      graph,
      colors,
      props.orientation,
      props.nodeWidth,
      props.nodePadding,
      props.align,
      props.iterations,
      props.linkColor,
      props.linkOpacity,
      props.labels,
      fmtValue,
    ],
  );

  const n = model.nodes.length;
  const vertical = props.orientation === 'vertical';
  const from = root.messages.from ?? 'From';
  const to = root.messages.to ?? 'To';
  const incoming = root.messages.incoming ?? 'Incoming';
  const outgoing = root.messages.outgoing ?? 'Outgoing';

  const event = (a: ActiveItem | null): SankeyItemEvent<T> | null => {
    if (!a) return null;
    if (a.position >= n) {
      const l = model.links[a.position - n];
      if (!l) return null;
      const s = graph.ids[l.source] as string;
      const t = graph.ids[l.target] as string;
      return {
        type: 'link',
        id: s,
        name: `${model.nodes[l.source]?.name ?? s} → ${model.nodes[l.target]?.name ?? t}`,
        value: l.value,
        datum: data[l.input] ?? null,
        source: s,
        target: t,
      };
    }
    const d = model.nodes[a.position];
    if (!d) return null;
    return {
      type: 'node',
      id: graph.ids[d.index] as string,
      name: d.name,
      value: d.value,
      datum: null,
    };
  };

  const adapter = useMemo<ChartAdapter>(() => {
    const item = (p: number): ActiveItem | null => {
      if (p < 0) return null;
      const node = p < n ? model.nodes[p] : null;
      if (p < n && !(node && node.value > 0)) return null;
      if (p >= n && !model.links[p - n]) return null;
      const a = model.anchor(p);
      return { position: p, series: p < n ? p : (model.links[p - n]?.source ?? 0), x: a.x, y: a.y };
    };
    const firstLayer = model.layers[0] ?? [];
    const lastLayer = model.layers.at(-1) ?? [];
    return {
      marks: model.marks,
      hitTest: (x, y) => item(model.hitTest(x, y)),
      tooltip: (a) => {
        if (a.position >= n) {
          const l = model.links[a.position - n];
          if (!l) return null;
          const s = model.nodes[l.source];
          const t = model.nodes[l.target];
          if (!s || !t) return null;
          return {
            title: `${s.name} → ${t.name}`,
            rows: [
              {
                key: 'value',
                label: root.messages.value,
                value: fmtValue(l.value),
                color: s.color,
                kind: 'bar',
              },
            ],
            ...(s.outgoing > 0
              ? {
                  footer: root.messages.ofParent(
                    sharePercent(l.value / s.outgoing, root.locale),
                    s.name,
                  ),
                }
              : {}),
          };
        }
        const d = model.nodes[a.position];
        if (!d) return null;
        const rows: TooltipRow[] = [];
        if (d.incoming > 0)
          rows.push({
            key: 'in',
            label: incoming,
            value: fmtValue(d.incoming),
            color: d.color,
            kind: 'bar',
          });
        if (d.outgoing > 0)
          rows.push({
            key: 'out',
            label: outgoing,
            value: fmtValue(d.outgoing),
            color: d.color,
            kind: 'bar',
          });
        return { title: d.name, rows };
      },
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => {
        const cur = a && a.position < n ? a.position : -1;
        if (key === 'first' || (cur < 0 && key !== 'last')) return item(firstLayer[0] ?? -1);
        if (key === 'last' || cur < 0) return item(lastLayer.at(-1) ?? -1);
        const across = vertical ? key === 'next' || key === 'prev' : key === 'up' || key === 'down';
        const forward = key === 'next' || key === 'down';
        return item(
          model.neighbor(
            cur,
            across ? (forward ? 'next' : 'prev') : forward ? 'nextLayer' : 'prevLayer',
          ),
        );
      },
      itemAt: (p) => item(p),
      pointCount: model.links.length,
    };
  }, [model, n, vertical, fmtValue, root.messages, root.locale, incoming, outgoing]);

  const series = useMemo<SeriesInfo[]>(() => [], []);
  const table = useMemo<DataTable>(
    () => ({
      columns: [from, to, messages.value],
      rows: model.links.map((l) => [
        model.nodes[l.source]?.name ?? '',
        model.nodes[l.target]?.name ?? '',
        fmtValue(l.value),
      ]),
    }),
    [model, fmtValue, from, to, messages.value],
  );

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
      kind="Sankey chart"
      adapter={adapter}
      frame={null}
      plot={model.plot}
      series={series}
      toggleSeries={noop}
      labels={model.labels}
      empty={model.links.length === 0}
      tooltip={tooltipOpts}
      legend={false}
      table={table}
      dimOnActive
      clip={false}
      onActiveChange={(a) => props.onHover?.(event(a))}
      onItemClick={(a) => {
        const e = event(a);
        if (e) props.onClick?.(e);
      }}
    />
  );
}

function noop() {}
