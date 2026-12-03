// What the Benchmark Lab measures: variants (library + renderer), scenarios and conditions.
// Shared by run.mjs (host), runner.mjs (inside the Playwright image) and targets.mjs.

/** Library pages × renderers. Every competitor draws with canvas 2D (its fastest default). */
export const VARIANTS = {
  'jafari-canvas': { lib: 'jafari', renderer: 'canvas', label: 'Jafari (canvas)' },
  'jafari-svg': { lib: 'jafari', renderer: 'svg', label: 'Jafari (svg)' },
  'jafari-auto': { lib: 'jafari', renderer: 'auto', label: 'Jafari (auto)' },
  // Added by run.mjs when the installed @startupjafari/charts declares a 'webgl' renderer.
  'jafari-webgl': { lib: 'jafari', renderer: 'webgl', label: 'Jafari (webgl)' },
  chartjs: { lib: 'chartjs', renderer: 'canvas', label: 'Chart.js' },
  echarts: { lib: 'echarts', renderer: 'canvas', label: 'ECharts' },
  uplot: { lib: 'uplot', renderer: 'canvas', label: 'uPlot' },
};

export const CHARTS = ['line', 'area', 'bar', 'scatter'];
export const SIZES = [1_000, 10_000, 100_000, 1_000_000];
export const DASHBOARD = 24;

/**
 * Browser conditions. Inside Docker there is no GPU passthrough, so "normal" already
 * rasterises in software; the WebGL renderer string recorded per condition shows what each
 * one really got.
 */
export const CONDITIONS = {
  normal: { label: 'Normal', args: [], cpu: 1 },
  nogpu: {
    label: 'No GPU (--disable-gpu, SwiftShader)',
    args: ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    cpu: 1,
  },
  cpu4: { label: 'Weak device (CPU 4× throttled)', args: [], cpu: 4 },
  cpu6: { label: 'Weak device (CPU 6× throttled)', args: [], cpu: 6 },
};

/**
 * SVG draws one DOM node per bar or scatter point; the docs recommend it up to ~10k marks
 * and `auto` switches to canvas above that, so SVG is not run for bars/scatter beyond 10k.
 * Lines and areas are downsampled before drawing and run at every size.
 */
const svgSkipped = (chart, points) => (chart === 'bar' || chart === 'scatter') && points > 10_000;

function cells(variants, charts, sizes, count) {
  const out = [];
  for (const chart of charts)
    for (const points of sizes)
      for (const variant of variants) {
        if (VARIANTS[variant].renderer === 'svg' && svgSkipped(chart, points)) continue;
        out.push({ variant, chart, points, charts: count });
      }
  return out;
}

/**
 * Profiles: `full` (the report), `quick` (smoke test of the pipeline) and `targets`.
 * The throttled and no-GPU conditions run a reduced matrix (canvas variants, line and
 * scatter, 10k–1M) to keep a full run within a couple of hours.
 */
export function plan(profile, { variants, conditions }) {
  const all = variants;
  const canvasOnly = variants.filter((v) => !['jafari-svg', 'jafari-auto'].includes(v));
  const byCondition = {};
  for (const condition of conditions) {
    let list;
    if (profile === 'quick') {
      list = [
        ...cells(canvasOnly, ['line', 'scatter'], [10_000, 100_000], 1),
        ...cells(canvasOnly, ['line'], [1_000], DASHBOARD),
      ];
    } else if (condition === 'normal') {
      list = [
        ...cells(all, CHARTS, SIZES, 1),
        ...cells(all, CHARTS, [1_000, 10_000], DASHBOARD),
        ...cells(all, ['line'], [100_000], DASHBOARD),
      ];
    } else {
      list = [
        ...cells(canvasOnly, ['line', 'scatter'], [10_000, 100_000, 1_000_000], 1),
        ...cells(canvasOnly, ['line'], [1_000], DASHBOARD),
      ];
    }
    byCondition[condition] = list;
  }
  return byCondition;
}

/** Leak checks (normal condition only): 20 mount/unmount cycles. */
export function leakPlan(profile, variants) {
  if (profile === 'quick') return cells(variants, ['line'], [10_000], 1);
  return [
    ...cells(variants, CHARTS, [10_000], 1),
    ...cells(variants, ['line'], [1_000], DASHBOARD),
  ];
}
