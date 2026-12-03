import {
  formatAuto,
  formatPercent,
  type KeysMatching,
  type NumericKey,
} from '@startupjafari/charts-core';
import {
  buildSunburstModel,
  childKeys,
  SUNBURST_CENTER,
  type SunburstModel,
} from '@startupjafari/charts-core/internal';
import { seriesColor } from '@startupjafari/charts-themes';
import { useCallback, useMemo, type KeyboardEvent, type ReactElement } from 'react';
import type { DataTable } from '../../components/ChartA11y';
import type { LegendOptions } from '../../components/ChartLegend';
import type { TooltipOptions } from '../../components/ChartTooltip';
import { ChartView, type SurfaceHandlers } from '../../components/ChartView';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { useControllableState } from '../../hooks/useControllableState';
import { useChartRoot, type BaseChartProps } from '../../internal/useChartRoot';
import type { ActiveItem, ChartAdapter, SeriesInfo } from '../../providers/ChartContext';
import { CenterLabel } from '../polar/CenterLabel';
import { fromNodes, fromRows, type TreemapDatum, type TreemapItem } from '../treemap/hierarchy';

/** A node of hierarchical sunburst data (the same shape as `TreemapDatum`). */
export type SunburstDatum = TreemapDatum;

/** Payload of hover and click callbacks of a sunburst. */
export interface SunburstItemEvent<D> {
  /** The source row (flat data with `labelKey`) or hierarchy node; null for derived groups. */
  datum: D | null;
  /** Stable key of the arc (names joined by `/`). */
  key: string;
  name: string;
  /** Names from the top-level category down to this arc. */
  path: string[];
  /** Value of the arc (the sum of its leaves for a parent). */
  value: number;
  /** Share of the visible total (0–1). */
  share: number;
  /** 1 = top-level category. */
  depth: number;
  /** True for an arc without children. */
  leaf: boolean;
}

interface SunburstCommonProps<D> extends BaseChartProps {
  /** Colours of the top-level categories, by position (default: the theme palette). */
  colors?: readonly string[];
  /** Formats values in the centre, tooltips and the data table. */
  valueFormatter?: (value: number) => string;
  /** Tooltip of the active arc: `false` hides it (the centre still shows it). */
  tooltip?: boolean | TooltipOptions;
  /** Top-level categories; clicking one hides its branch. Default: shown for 2–12 categories. */
  legend?: boolean | LegendOptions;
  /** Names on arcs that fit, along the radius (default true). */
  labels?: boolean;
  /** Centre hole as a share of the radius, 0–0.9 (default 0.3). */
  hole?: number;
  /** Rings drawn below the centre (default: every level). Deeper levels appear on zoom. */
  depth?: number;
  /** Gap between arcs and rings, px (default 1.5). */
  gap?: number;
  /** Corner radius of the arcs, px (default 2). */
  cornerRadius?: number;
  /** Name and value of the centre (or of the hovered arc) in the hole (default true). */
  centerLabel?: boolean;
  /**
   * Click (or Enter on) an arc with children to zoom into it: it moves to the centre and its
   * children fill the rings. Click the centre, press Backspace or use the breadcrumb to zoom
   * out. Default true.
   */
  drilldown?: boolean;
  /**
   * Controlled zoom: names from the top-level category down to the arc in the centre
   * (`[]` = the whole tree). Siblings with equal names are addressed as `name#1`, `name#2`…
   */
  drilldownPath?: readonly string[];
  /** Called with the new path (as in `drilldownPath`) when the user zooms in or out. */
  onDrilldownPathChange?: (path: string[]) => void;
  /** Controlled hidden top-level categories (names); the legend toggles them. */
  hiddenSeries?: readonly string[];
  /** Initially hidden categories when `hiddenSeries` is not controlled. */
  defaultHiddenSeries?: readonly string[];
  /** Called when the legend shows or hides a category. */
  onHiddenSeriesChange?: (hidden: string[]) => void;
  /** Called when the active arc changes; `null` when the pointer leaves. */
  onHover?: (event: SunburstItemEvent<D> | null) => void;
  /** Called on a click, tap or Enter on an arc (also when it zooms in). */
  onClick?: (event: SunburstItemEvent<D>) => void;
}

/** Hierarchical data: a root node, or a list of top-level nodes. */
export interface SunburstHierarchyProps extends SunburstCommonProps<SunburstDatum> {
  /** A root node, or the top-level nodes. */
  data: SunburstDatum | readonly SunburstDatum[];
  groupKey?: undefined;
  subgroupKey?: undefined;
  labelKey?: undefined;
  valueKey?: undefined;
}

/** Flat rows grouped into categories (and optional subcategories). */
export interface SunburstRowsProps<T extends object> extends SunburstCommonProps<T> {
  /** One row per leaf (or per value to sum). */
  data: readonly T[];
  /** Top-level category of each row (the first ring). */
  groupKey: KeysMatching<T, string | number>;
  /** Optional second level. */
  subgroupKey?: KeysMatching<T, string | number>;
  /** Name of each row's arc; without it rows of a (sub)group are summed into one arc. */
  labelKey?: KeysMatching<T, string | number>;
  /** Field holding each row's value. */
  valueKey: NumericKey<T>;
}

/** Props of `SunburstChart`: hierarchical data or flat rows. */
export type SunburstChartProps<T extends object = SunburstDatum> =
  SunburstHierarchyProps | SunburstRowsProps<T>;

type Source = object;
type Model = SunburstModel<TreemapItem<Source>>;

const BREADCRUMB = 34;

function sharePercent(share: number, locale: string): string {
  return share > 0 && share < 0.001
    ? `<${formatPercent(0.001, locale, 1)}`
    : formatPercent(share, locale, share < 0.1 ? 1 : 0);
}

/**
 * Sunburst: a hierarchy as rings of arcs, each arc's angle proportional to its value.
 * Clicking an arc zooms into it (the arcs morph to their new angles and rings).
 */
export function SunburstChart<T extends object>(props: SunburstChartProps<T>): ReactElement {
  const root = useChartRoot(props, { height: 380 });
  const { valueFormatter } = props;
  const { data, groupKey, subgroupKey, labelKey, valueKey } = props;
  const tree = useMemo<TreemapItem<Source>>(
    () =>
      groupKey !== undefined && valueKey !== undefined
        ? fromRows(data as readonly T[], { groupKey, subgroupKey, labelKey, valueKey })
        : fromNodes(data as SunburstDatum | readonly SunburstDatum[]),
    [data, groupKey, subgroupKey, labelKey, valueKey],
  );
  const colors = useMemo(
    () => (tree.children ?? []).map((c, i) => c.color ?? props.colors?.[i] ?? seriesColor(i)),
    [tree, props.colors],
  );

  const [hiddenList, setHidden] = useControllableState<readonly string[]>(
    props.hiddenSeries,
    props.defaultHiddenSeries ?? [],
    props.onHiddenSeriesChange as ((h: readonly string[]) => void) | undefined,
  );
  const hidden = useMemo(() => new Set(hiddenList), [hiddenList]);
  const toggleSeries = useCallback(
    (key: string) =>
      setHidden(hidden.has(key) ? hiddenList.filter((h) => h !== key) : [...hiddenList, key]),
    [hidden, hiddenList, setHidden],
  );

  const drillable = props.drilldown !== false;
  const [path, setPath] = useControllableState<readonly string[]>(
    props.drilldownPath,
    [],
    props.onDrilldownPathChange as ((path: readonly string[]) => void) | undefined,
  );
  const focusKey = drillable && path.length ? path.join('/') : null;

  const fmtValue = useCallback(
    (v: number) => (valueFormatter ? valueFormatter(v) : formatAuto(v, root.locale)),
    [valueFormatter, root.locale],
  );

  const model: Model = useMemo(() => {
    const build = (focus: string | null) =>
      buildSunburstModel<TreemapItem<Source>>({
        width: root.width,
        height: root.height,
        data: tree,
        colors,
        hidden,
        focus,
        top: focus ? BREADCRUMB : 0,
        ...(props.hole !== undefined ? { hole: props.hole } : {}),
        ...(props.depth !== undefined ? { depth: props.depth } : {}),
        ...(props.gap !== undefined ? { gap: props.gap } : {}),
        ...(props.cornerRadius !== undefined ? { cornerRadius: props.cornerRadius } : {}),
        labels: props.labels !== false,
      });
    const m = build(focusKey);
    // A stale focus (data changed, branch hidden) falls back to the whole tree.
    return focusKey && m.focus.key === null ? build(null) : m;
  }, [
    root.width,
    root.height,
    tree,
    colors,
    hidden,
    focusKey,
    props.hole,
    props.depth,
    props.gap,
    props.cornerRadius,
    props.labels,
  ]);

  const share = useCallback((v: number) => (model.total > 0 ? v / model.total : 0), [model.total]);
  const event = (a: ActiveItem | null): SunburstItemEvent<Source> | null => {
    const t = a ? model.arcs[a.position] : undefined;
    if (!t) return null;
    return {
      datum: t.node.data.source,
      key: t.key,
      name: t.name,
      path: t.path,
      value: t.value,
      share: share(t.value),
      depth: t.depth,
      leaf: t.node.children.length === 0,
    };
  };

  const adapter = useMemo<ChartAdapter>(() => {
    const { arcs } = model;
    const item = (p: number): ActiveItem | null => {
      const t = arcs[p];
      if (!t) return null;
      const a = model.anchor(p);
      return { position: p, series: t.branch, x: a.x, y: a.y };
    };
    return {
      marks: model.marks,
      hitTest: (x, y) => {
        const hit = model.hitTest(x, y);
        return hit >= 0 ? item(hit) : null;
      },
      tooltip: (a) => {
        const t = arcs[a.position];
        if (!t) return null;
        const parent = t.parent >= 0 ? arcs[t.parent] : null;
        const parentValue = parent ? parent.value : model.focus.key ? model.focus.value : 0;
        const parentName = parent ? parent.name : model.focus.name;
        return {
          title: t.path.slice(0, -1).join(' › '),
          rows: [
            {
              key: t.key,
              label: t.name,
              value: `${fmtValue(t.value)} · ${sharePercent(share(t.value), root.locale)}`,
              color: t.color,
              kind: 'slice',
            },
          ],
          ...(parentValue > 0 && parentName
            ? {
                footer: root.messages.ofParent(
                  sharePercent(t.value / parentValue, root.locale),
                  parentName,
                ),
              }
            : {}),
        };
      },
      activeMarks: (a) => model.activeMarks(a.position),
      move: (a, key) => {
        if (!arcs.length) return null;
        const cur = a?.position ?? -1;
        if (key === 'first' || (cur < 0 && key !== 'prev' && key !== 'last')) return item(0);
        if (key === 'last' || cur < 0) return item(arcs.length - 1);
        const dir =
          key === 'next' ? 'next' : key === 'prev' ? 'prev' : key === 'up' ? 'parent' : 'child';
        return item(model.neighbor(cur, dir));
      },
      itemAt: (p) => item(p),
      pointCount: arcs.length,
    };
  }, [model, fmtValue, share, root.locale, root.messages]);

  const visibleBranches = model.branches.filter((b) => b.value > 0);
  const series = useMemo<SeriesInfo[]>(
    () =>
      model.branches
        .filter((b) => b.value > 0)
        .map((b) => ({
          id: b.key,
          label: b.name,
          color: b.color,
          kind: 'slice',
          symbol: 'circle',
          visible: !b.hidden,
          ...(!b.hidden && model.total > 0
            ? { value: sharePercent(b.value / model.total, root.locale) }
            : {}),
        })),
    [model, root.locale],
  );

  // The table lists every node of the data (not only the rings in view).
  const table = useMemo<DataTable>(() => {
    const rows: string[][] = [];
    const topKeys = childKeys(
      '',
      (tree.children ?? []).map((c) => ({ data: c })),
    );
    const visit = (n: TreemapItem<Source>, names: string[], top: boolean) => {
      for (const [i, c] of (n.children ?? []).entries()) {
        if (top && hidden.has(topKeys[i] as string)) continue;
        const v = sum(c);
        if (!(v > 0)) continue;
        const p = [...names, c.name];
        rows.push([p.join(' › '), fmtValue(v), sharePercent(share(v), root.locale)]);
        visit(c, p, false);
      }
    };
    visit(tree, [], true);
    return { columns: [root.messages.category, root.messages.value, root.messages.share], rows };
  }, [tree, hidden, fmtValue, share, root.locale, root.messages]);

  // ---- Zoom (drill-down) ----------------------------------------------------------------------
  const zoomTo = (next: readonly string[]) => {
    setPath(next);
    root.store.setState({ active: null, source: null });
  };
  const current = model.focus.key ? path : [];
  const zoomOut = () => zoomTo(current.slice(0, -1));
  /** Path segments (as in `drilldownPath`) of an arc: the centre's, then each ring's own name. */
  const pathOf = (index: number): string[] => {
    const chain: number[] = [];
    for (let j = index; j >= 0; j = model.arcs[j]?.parent ?? -1) chain.unshift(j);
    const out = [...current];
    let prefix = model.focus.key ?? '';
    for (const j of chain) {
      const key = (model.arcs[j] as Model['arcs'][number]).key;
      out.push(prefix ? key.slice(prefix.length + 1) : key);
      prefix = key;
    }
    return out;
  };
  const onItemClick = (a: ActiveItem) => {
    const e = event(a);
    if (e) (props.onClick as ((e: SunburstItemEvent<Source>) => void) | undefined)?.(e);
    const t = model.arcs[a.position];
    if (drillable && t?.expandable) zoomTo(pathOf(a.position));
  };
  const surfaceHandlers: SurfaceHandlers | undefined = drillable
    ? {
        onPointerUp: (_e, x, y) => {
          if (current.length && model.hitTest(x, y) === SUNBURST_CENTER) zoomOut();
        },
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key !== 'Backspace' || !current.length) return false;
          e.preventDefault();
          zoomOut();
          return true;
        },
      }
    : undefined;

  const controls =
    drillable && model.focus.key ? (
      <Breadcrumbs
        label={root.messages.breadcrumb}
        names={[tree.name || root.messages.all, ...model.focus.path]}
        backLabel={root.messages.back}
        onBack={zoomOut}
        onSelect={(i) => zoomTo(current.slice(0, i))}
        style={{ position: 'absolute', left: 0, top: 0, right: 0, height: BREADCRUMB - 6 }}
      />
    ) : null;

  const tooltipOpts =
    props.tooltip === false
      ? false
      : props.tooltip === true || props.tooltip === undefined
        ? {}
        : props.tooltip;
  const legendOpts =
    props.legend === false
      ? false
      : props.legend === true
        ? {}
        : props.legend === undefined
          ? visibleBranches.length >= 2 && visibleBranches.length <= 12
            ? {}
            : false
          : props.legend;

  const html =
    props.centerLabel !== false && model.arcs.length ? (
      <CenterLabel
        x={model.cx}
        y={model.cy}
        size={model.hole * 2}
        render={(a) => {
          const e = event(a);
          return e
            ? { value: fmtValue(e.value), label: e.name }
            : {
                value: fmtValue(model.focus.value),
                label: model.focus.name || root.messages.total,
              };
        }}
      />
    ) : null;

  return (
    <ChartView
      root={root}
      base={props}
      kind="Sunburst chart"
      adapter={adapter}
      frame={null}
      plot={model.plot}
      series={series}
      toggleSeries={toggleSeries}
      labels={model.labels}
      empty={model.arcs.length === 0 && hidden.size === 0}
      tooltip={tooltipOpts}
      legend={legendOpts}
      table={table}
      dimOnActive
      clip={false}
      html={html}
      controls={controls}
      {...(surfaceHandlers ? { surfaceHandlers } : {})}
      onActiveChange={(a) =>
        (props.onHover as ((e: SunburstItemEvent<Source> | null) => void) | undefined)?.(event(a))
      }
      onItemClick={onItemClick}
    />
  );
}

function sum(n: TreemapItem<object>): number {
  if (n.children?.length) return n.children.reduce((s, c) => s + sum(c), 0);
  const v = n.value ?? 0;
  return Number.isFinite(v) && v > 0 ? v : 0;
}
