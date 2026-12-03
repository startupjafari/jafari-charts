import { createElement, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { subscribeZoom } from '../internal/zoomEvents';
import { useChart, type ChartInstance } from '../providers/ChartContext';
import { useChartConfig } from '../providers/ChartProvider';
import { mergePlugins } from './merge';
import type { ChartPlugin } from './types';

const LAYER: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  overflow: 'visible',
  pointerEvents: 'none',
};

function SvgLayer(props: {
  plugins: readonly ChartPlugin[];
  layer: 'background' | 'foreground';
  chart: ChartInstance;
}) {
  const { chart, layer } = props;
  const items = props.plugins.filter((p) => p[layer]);
  if (!items.length) return null;
  return (
    <svg
      className={`jc-plugin jc-plugin-${layer}`}
      width={chart.width}
      height={chart.height}
      viewBox={`0 0 ${chart.width} ${chart.height}`}
      aria-hidden="true"
      focusable="false"
      style={LAYER}
    >
      {items.map((p) =>
        createElement(p[layer] as NonNullable<ChartPlugin['background']>, { key: p.name, chart }),
      )}
    </svg>
  );
}

/** Foreground SVG, HTML layer and the event wiring of the plugins. */
function Front({ plugins, chart }: { plugins: readonly ChartPlugin[]; chart: ChartInstance }) {
  const html = plugins.filter((p) => p.html);
  const anchor = useRef<HTMLDivElement>(null);
  const latest = useRef({ plugins, chart });
  latest.current = { plugins, chart };
  const { store } = chart;
  const hover = plugins.some((p) => p.onHover);
  const click = plugins.some((p) => p.onClick);
  const zoom = plugins.some((p) => p.onZoom);

  useEffect(() => {
    if (!hover) return;
    let key = '';
    const check = () => {
      const { active, source } = store.getState();
      const next = active ? `${active.position}:${active.series}` : '';
      if (next === key) return;
      key = next;
      const { plugins: list, chart: c } = latest.current;
      for (const p of list) p.onHover?.({ item: active, source }, c);
    };
    return store.subscribe(check);
  }, [store, hover]);

  useEffect(() => {
    if (!zoom) return;
    return subscribeZoom(store, (event) => {
      const { plugins: list, chart: c } = latest.current;
      for (const p of list) p.onZoom?.(event, c);
    });
  }, [store, zoom]);

  useEffect(() => {
    // The layers element (`.jc-layers`) holds the surface: clicks and keys bubble to it.
    const layers = anchor.current?.parentElement;
    if (!click || !layers) return;
    const emit = (
      item: ReturnType<ChartInstance['adapter']['hitTest']>,
      source: 'pointer' | 'keyboard',
    ) => {
      if (!item) return;
      const { plugins: list, chart: c } = latest.current;
      for (const p of list) p.onClick?.({ item, source }, c);
    };
    const onClick = (e: MouseEvent) => {
      const r = layers.getBoundingClientRect();
      emit(latest.current.chart.adapter.hitTest(e.clientX - r.left, e.clientY - r.top), 'pointer');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== layers || (e.key !== 'Enter' && e.key !== ' ')) return;
      emit(store.getState().active, 'keyboard');
    };
    layers.addEventListener('click', onClick);
    layers.addEventListener('keydown', onKey);
    return () => {
      layers.removeEventListener('click', onClick);
      layers.removeEventListener('keydown', onKey);
    };
  }, [store, click]);

  return (
    <>
      <SvgLayer plugins={plugins} layer="foreground" chart={chart} />
      <div
        ref={anchor}
        className="jc-plugin jc-plugin-html"
        style={{ ...LAYER, width: chart.width, height: chart.height }}
      >
        {html.map((p) =>
          createElement(p.html as NonNullable<ChartPlugin['html']>, { key: p.name, chart }),
        )}
      </div>
    </>
  );
}

/**
 * Renders the plugins of a chart (its `plugins` prop merged with `ChartProvider`'s) at one
 * of the two slots of `ChartView`: `background` before the data layers, `foreground` after
 * them (the foreground slot also wires the plugins' event handlers).
 *
 * @internal Rendered by `ChartView`.
 */
export function ChartPluginLayer({
  layer,
  plugins,
}: {
  layer: 'background' | 'foreground';
  plugins: readonly ChartPlugin[] | undefined;
}) {
  const config = useChartConfig();
  const chart = useChart();
  const list = useMemo(() => mergePlugins(config.plugins, plugins), [config.plugins, plugins]);
  if (!list.length) return null;
  return layer === 'background' ? (
    <SvgLayer plugins={list} layer="background" chart={chart} />
  ) : (
    <Front plugins={list} chart={chart} />
  );
}
