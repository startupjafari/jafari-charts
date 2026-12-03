/**
 * The in-page half of the Benchmark Lab. Every library page installs the same harness with
 * its own adapter, so data, sizes, timing and the scripted interactions are identical; only
 * the adapter (a thin wrapper over each library's public API) differs.
 *
 * Query params: chart (line|area|bar|scatter), points, charts (1 or a dashboard count),
 * renderer (Jafari only). The harness exposes `window.__cmp` for `runner.mjs`.
 */
import { makeColumns, type ChartKind, type Columns } from './data';

export interface ChartSize {
  width: number;
  height: number;
}

export interface BenchConfig extends ChartSize {
  chart: ChartKind;
  points: number;
  charts: number;
  /** Renderer requested from the library (Jafari: svg | canvas | auto | webgl …). */
  renderer: string;
  /** Pixel ratio passed to libraries that take one explicitly. */
  dpr: number;
}

/**
 * A thin wrapper over one library's public API. `N` is the library's native data form:
 * `prepare` converts the shared columns before any timing starts; `window` cuts a range out
 * of prepared data and is part of the timed per-frame work while streaming (it is what an
 * app would do with that library).
 */
export interface Adapter<N> {
  lib: string;
  prepare(columns: Columns, config: BenchConfig): N;
  window(data: N, from: number, count: number): N;
  /** Creates one chart per host (all on the same data). */
  mount(hosts: HTMLElement[], data: N, config: BenchConfig): void;
  /** Replaces the data of every chart. */
  setData(data: N): void;
  /** Shows the x range [lo, hi] (x is the point index, ± jitter for scatter). */
  setView(lo: number, hi: number): void;
  /** Returns to the full x range. */
  resetView(): void;
  /** Destroys every chart and removes its DOM. */
  unmount(): void;
  /** True once every chart has drawn its current data (checked at the end of a frame). */
  ready(): boolean;
}

export interface FrameStats {
  frames: number;
  fps: number;
  p50FrameMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  /** Frame intervals over 25 ms (a missed frame at 60 Hz). */
  slowFrames: number;
}

/** Extra points beyond `points` for the streaming window to slide into. */
const STREAM_EXTRA = 4000;
/** Points appended (and dropped) per frame while streaming. */
const STREAM_STEP = 10;

declare global {
  interface Window {
    __cmp?: Record<string, (...args: never[]) => unknown>;
    __longTasks: number[];
  }
}

const frame = () =>
  new Promise<number>((resolve) =>
    requestAnimationFrame(() => setTimeout(() => resolve(performance.now()), 0)),
  );

const quantile = (values: number[], q: number) => {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))] as number;
};

function readConfig(): BenchConfig {
  const p = new URLSearchParams(location.search);
  const charts = Number(p.get('charts') ?? 1);
  const dashboard = charts > 1;
  return {
    chart: (p.get('chart') ?? 'line') as ChartKind,
    points: Number(p.get('points') ?? 1000),
    charts,
    renderer: p.get('renderer') ?? 'canvas',
    dpr: window.devicePixelRatio || 1,
    // Single chart: 960 × 400. Dashboard: 4 columns of 300 × 150 (24 charts fit 1280 × 1000).
    width: dashboard ? 300 : 960,
    height: dashboard ? 150 : 400,
  };
}

function createHosts(stage: HTMLElement, config: BenchConfig): HTMLElement[] {
  stage.replaceChildren();
  stage.style.cssText = `display:grid;gap:8px;grid-template-columns:repeat(${
    config.charts > 1 ? 4 : 1
  },${config.width}px);padding:8px`;
  return Array.from({ length: config.charts }, () => {
    const host = document.createElement('div');
    host.style.cssText = `width:${config.width}px;height:${config.height}px;overflow:hidden;position:relative`;
    stage.append(host);
    return host;
  });
}

export function install<N>(adapter: Adapter<N>): void {
  window.__longTasks = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__longTasks.push(e.duration);
  }).observe({ type: 'longtask', buffered: true });
  const config = readConfig();
  const stage = document.getElementById('stage') as HTMLElement;
  // Initial data plus room to stream into; the first `points` are the mounted dataset.
  const full = adapter.prepare(makeColumns(config.chart, config.points + STREAM_EXTRA, 1), config);
  let initial: N | null = adapter.window(full, 0, config.points);
  let mounted = false;
  const xMax = config.points - 1;

  const settle = async (t0: number) => {
    for (let i = 0; i < 1200; i++) {
      const t = await frame();
      if (adapter.ready()) return t - t0;
    }
    return NaN;
  };

  /** rAF loop for `ms`; `step(progress)` runs at the start of every frame. */
  const drive = (ms: number, step: (progress: number) => void) =>
    new Promise<FrameStats>((resolve) => {
      const intervals: number[] = [];
      let start = -1;
      let last = 0;
      const tick = (now: number) => {
        if (start < 0) {
          start = last = now;
        } else {
          intervals.push(now - last);
          last = now;
        }
        if (now - start >= ms) {
          const total = (now - start) / 1000;
          resolve({
            frames: intervals.length,
            fps: intervals.length / total,
            p50FrameMs: quantile(intervals, 0.5),
            p95FrameMs: quantile(intervals, 0.95),
            maxFrameMs: Math.max(0, ...intervals),
            slowFrames: intervals.filter((d) => d > 25).length,
          });
          return;
        }
        step((now - start) / ms);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

  const api = {
    config: () => config,
    /**
     * Warm-up: mounts and destroys one chart with the full dataset, so code is parsed and any
     * lazy chunk the measured mount needs is loaded (Jafari's `auto` picks its renderer from
     * the scene size, so a small warm-up chart would not load the canvas chunk).
     */
    warmup: async () => {
      const hosts = createHosts(stage, { ...config, charts: 1 });
      adapter.mount(hosts, initial ?? adapter.window(full, 0, config.points), {
        ...config,
        charts: 1,
      });
      await settle(performance.now());
      adapter.unmount();
      stage.replaceChildren();
      await frame();
      return true;
    },
    /** Time to first render: from creating the charts to the end of the frame they are drawn in. */
    mount: async () => {
      const hosts = createHosts(stage, config);
      const data = initial ?? adapter.window(full, 0, config.points);
      // Start right after a frame, like `update`, so both include the wait for the next one.
      await frame();
      const t0 = performance.now();
      adapter.mount(hosts, data, config);
      mounted = true;
      return settle(t0);
    },
    unmount: async () => {
      const t0 = performance.now();
      adapter.unmount();
      stage.replaceChildren();
      mounted = false;
      const t = await frame();
      return t - t0;
    },
    /** Releases the harness' own reference to the initial dataset (heap checks). */
    dropInitial: () => {
      initial = null;
      return true;
    },
    /** Replaces the whole dataset (new seed, prepared before timing). */
    update: async (seed: number) => {
      const data = adapter.prepare(makeColumns(config.chart, config.points, seed), config);
      await frame();
      const t0 = performance.now();
      adapter.setData(data);
      return settle(t0);
    },
    /** Scripted 3 s zoom-in then pan back and forth: the viewport changes every frame. */
    pan: async (ms = 3000) => {
      const stats = await drive(ms, (p) => {
        const minSpan = 0.05;
        // First third: zoom from the full range to 5%; then pan right, left and back.
        const zooming = p < 1 / 3;
        const span = zooming ? Math.pow(minSpan, p * 3) : minSpan;
        const swing = zooming ? 0 : 0.45 * Math.sin(((p - 1 / 3) / (2 / 3)) * Math.PI * 2);
        const center = Math.min(1 - span / 2, Math.max(span / 2, 0.5 + swing));
        adapter.setView((center - span / 2) * xMax, (center + span / 2) * xMax);
      });
      adapter.resetView();
      await settle(performance.now());
      return stats;
    },
    /** Live append: every frame STREAM_STEP points arrive and as many old ones drop off. */
    stream: async (ms = 3000) => {
      let offset = 0;
      const stats = await drive(ms, () => {
        offset = Math.min(STREAM_EXTRA, offset + STREAM_STEP);
        adapter.setData(adapter.window(full, offset, config.points));
      });
      await settle(performance.now());
      return stats;
    },
    /** Shows one x range and waits until it is drawn (checks and screenshots). */
    view: async (lo: number, hi: number) => {
      const t0 = performance.now();
      adapter.setView(lo, hi);
      return settle(t0);
    },
    /** Idle rAF rate with nothing to do (the FPS ceiling of this browser/condition). */
    idle: (ms = 1000) => drive(ms, () => {}),
    isMounted: () => mounted,
    longTasks: () => window.__longTasks.splice(0),
  };
  window.__cmp = api as unknown as Window['__cmp'];
}
