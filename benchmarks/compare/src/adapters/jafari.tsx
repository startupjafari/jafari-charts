import { AreaChart, BarChart, LineChart, ScatterChart, type Renderer } from '@startupjafari/charts';
import { createPortal, flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import type { Adapter, BenchConfig } from '../harness';

/** Jafari's native input: an array of row objects (`data` + `xKey` / `yKey`). */
type Row = { x: number; y: number };

interface State {
  hosts: HTMLElement[];
  data: Row[];
  view: readonly [number, number] | null;
  config: BenchConfig;
}

function JafariChart({ data, view, config }: Omit<State, 'hosts'>) {
  const common = {
    data,
    xKey: 'x' as const,
    yKey: 'y' as const,
    width: config.width,
    height: config.height,
    // Forward-compatible: any renderer the installed version accepts (e.g. 'webgl').
    renderer: config.renderer as Renderer,
    animation: false as const,
  };
  switch (config.chart) {
    case 'bar':
      return (
        <BarChart
          {...common}
          categoryRange={view ? [Math.round(view[0]), Math.round(view[1])] : null}
        />
      );
    case 'scatter':
      return <ScatterChart {...common} pointSize={4} xDomain={view} />;
    case 'area':
      // Straight segments like the other libraries' defaults (Jafari's default is monotone).
      return <AreaChart {...common} curve="linear" xAxis={{ type: 'number' }} xDomain={view} />;
    default:
      return <LineChart {...common} curve="linear" xAxis={{ type: 'number' }} xDomain={view} />;
  }
}

export function jafariAdapter(): Adapter<Row[]> {
  let root: Root | null = null;
  let rootEl: HTMLElement | null = null;
  let state: State | null = null;

  // One React root renders every chart (portals into the grid cells): one commit per change,
  // as in an app that renders a dashboard.
  const render = () => {
    const s = state;
    flushSync(() =>
      root?.render(
        s
          ? s.hosts.map((host, i) =>
              createPortal(<JafariChart data={s.data} view={s.view} config={s.config} />, host, i),
            )
          : null,
      ),
    );
  };

  return {
    lib: 'jafari',
    prepare: ({ x, y }) => {
      const rows: Row[] = new Array(x.length);
      for (let i = 0; i < x.length; i++) rows[i] = { x: x[i] as number, y: y[i] as number };
      return rows;
    },
    window: (rows, from, count) => rows.slice(from, from + count),
    mount(hosts, data, config) {
      rootEl = document.createElement('div');
      document.body.append(rootEl);
      root = createRoot(rootEl);
      state = { hosts, data, view: null, config };
      render();
    },
    setData(data) {
      if (!state) return;
      state = { ...state, data };
      render();
    },
    setView(lo, hi) {
      if (!state) return;
      state = { ...state, view: [lo, hi] };
      render();
    },
    resetView() {
      if (!state) return;
      state = { ...state, view: null };
      render();
    },
    unmount() {
      state = null;
      root?.unmount();
      rootEl?.remove();
      root = null;
      rootEl = null;
    },
    ready() {
      if (!state) return false;
      return state.hosts.every(
        (h) =>
          h.querySelector('.jc-root') !== null &&
          (h.querySelector('canvas') !== null || h.querySelector('.jc-series > *') !== null),
      );
    },
  };
}
