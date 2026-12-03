// Bundle-size check: builds realistic consumer imports against the *published* dist
// output (minified, tree-shaken, React external) and reports gzip sizes vs budgets.
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const root = resolve(import.meta.dirname, '..');
// Entries live inside the benchmarks workspace package so @startupjafari/* resolve to dist.
const tmp = join(root, 'benchmarks', '.size-tmp');

const use = (names, from) => `import { ${names} } from '${from}';\nglobalThis.__jc = [${names}];`;
const all = (from) => `import * as m from '${from}';\nglobalThis.__jc = m;`;

const CORE_EXTERNAL = [
  '@startupjafari/charts-core',
  '@startupjafari/charts-core/internal',
  '@startupjafari/charts-themes',
  '@startupjafari/charts-canvas',
  '@startupjafari/charts-webgl',
];

/**
 * name → [entry source, gzip budget in KB, extra externals]. Each entry is built like a consumer
 * app (full minification, tree shaking) and keeps only what it references.
 */
// +1 KB (Nov 2026): localised chart-type names (ru/kk) for accessible descriptions.
const scenarios = {
  'core: scales + ticks + format': [
    use(
      'createLinearScale, createTimeScale, linearTicks, formatNumber',
      '@startupjafari/charts-core',
    ),
    5,
  ],
  'core: base (scales, ticks, geometry, curves, data, formatting)': [
    use(
      'createLinearScale, createLogScale, createTimeScale, createBandScale, createPointScale, createOrdinalScale, linearTicks, niceDomain, PathBuilder, drawLine, drawArea, drawArc, drawRoundedRect, drawSymbol, drawCurve, stack, lttb, minMaxDownsample, numericColumn, timeColumn, toNumber, toTime, formatNumber, formatCompact, formatDate, getMessages, bisectLeft, nearestIndex, extent, createStore, tween, resolveEasing',
      '@startupjafari/charts-core',
    ) +
      // Engine glue every chart pulls in (internal since 1.0; kept so the row stays comparable).
      `\nimport { frameThrottle, zoomDomain } from '@startupjafari/charts-core/internal';\nglobalThis.__jci = [frameThrottle, zoomDomain];`,
    15,
  ],
  // 20 chart models; apps only pay for the models they import (see the app rows).
  // 39 → 41 KB (Dec 2026, measured +1.6 KB): parametric motion — redirectable `Motion`,
  // `TickFlow`, value carrying across data changes, animated cartesian views and presence.
  // Since 1.0 the chart models, layout and motion live in `@startupjafari/charts-core/internal`;
  // the row covers both entries, as before.
  // 41 → 45 KB (Dec 2026, measured 40.8 → 44.6 KB): histogram binning (Sturges,
  // Freedman–Diaconis, Scott, nice and explicit edges), the timeline model (lanes, packing,
  // milestones, progress, dependency arrows, hit tests, keyboard) and bar whiskers.
  // 45 → 47 KB (Dec 2026, measured 44.6 → 46.4 KB): large data — one-pass column reads, viewport
  // decimation (min-max grid, MinMaxLTTB), block summaries and bucket reuse for append-only
  // columns, cached stacks and domains.
  // 47 → 60 KB (Dec 2026, measured 46.4 → 59.2 KB): sunburst, sankey (layout + relaxation), tidy tree, force layout
  // (Barnes–Hut), network, GeoJSON projections (antimeridian cut, fitting) and the geo model.
  // Each lives in its own module, so only apps using a chart pay for it.
  'core: everything (incl. chart models)': [
    `${all('@startupjafari/charts-core')}\nimport * as i from '@startupjafari/charts-core/internal';\nglobalThis.__jci = i;`,
    60,
  ],
  'react layer: LineChart (core external)': [
    use('LineChart', '@startupjafari/charts-react'),
    25,
    CORE_EXTERNAL,
  ],
  // Measured 3.2 KB (Dec 2026): path resolution, on-demand loading, breadcrumbs (shared
  // with the treemap), the level transition and the live region. Only apps importing it pay.
  // 4 → 9 KB (Dec 2026, measured 8.0 KB): the morph between levels — scene marks flattened
  // to outlines, cutting (arcs, rects, bands), hit testing, outline matching and the
  // frame-by-frame player. It serves every chart, so no chart carries code of its own.
  'react layer: DrillDown (core external)': [
    use('DrillDown', '@startupjafari/charts-react'),
    9,
    CORE_EXTERNAL,
  ],
  // 30 → 32 KB: 2D scatter zoom/brush, calendar range selection, controlled drill-down.
  // 32 → 34 KB (Dec 2026, measured +2.0 KB): the cartesian motion driver (frame clock,
  // animated model, per-axis tick flow, label-width motion).
  // 34 → 36 KB (Dec 2026, measured +1.9 KB): the DrillDown component (see its row).
  // 36 → 41 KB (Dec 2026, measured +4.2 KB): the DrillDown morph (see its row) and the
  // scene that ChartView publishes to it.
  // 41 → 46 KB (Dec 2026, measured 40.3 → 44.9 KB): HistogramChart, CandlestickChart,
  // TimelineChart / GanttChart and the ColumnChart / BubbleChart aliases (see their rows).
  // Within 46 KB (Dec 2026, measured 44.9 → 45.7 KB): `incremental` column reads (append-only
  // buffers with spare room) and one-pass column reads in scatter charts.
  // 46 → 47 KB (Dec 2026, measured 45.7 → 46.3 KB): pluggable renderers — the renderer decision
  // (`'webgl'`, `'auto'` thresholds, GPU probe, fallback state, `data-jc-renderer`) and the
  // canvas layer that loads Canvas 2D, WebGL or a custom `RendererModule`. About the same
  // applies to the three app rows below.
  // 47 → 49 KB (Dec 2026, measured 46.3 → 48.0 KB): the plugin host (+0.7 KB, see the app
  // rows) and the three built-in
  // plugins (watermark, threshold bands, event markers).
  // 49 → 56 KB (Dec 2026, measured 48.0 → 55.3 KB): SunburstChart, SankeyChart, TreeChart, NetworkChart (drag, zoom)
  // and GeoChart (choropleth, points, zoom); see their rows.
  'react layer: all components (core external)': [
    all('@startupjafari/charts-react'),
    56,
    CORE_EXTERNAL,
  ],
  // Includes the stylesheet (~2.6 KB) and the Kazakh ICU fallback (~1.2 KB).
  // 34 → 36 KB: every chart's strings (funnel/treemap/heatmap, zoom announcements) live in the
  // shared en/ru/kk messages (~0.5 KB), and the cartesian engine gained the shared zoom/brush
  // gestures with category windows, keyboard pan and live-region announcements (~1.8 KB).
  // 37 → 38 KB (Nov 2026, measured +1.1 KB): wrapped category labels (balanced word wrap
  // with hyphen breaks, multi-line axis layout and <tspan> rendering, ~0.6 KB), integer
  // value ticks (~0.1 KB) and per-bar `colorBy` colours (~0.2 KB); the cartesian engine
  // ships them to every cartesian chart. The same +1 KB applies to the two rows below.
  // 38 → 42 KB (Dec 2026, measured +3.4 KB): cartesian charts animate their parameters
  // (x and value domains, series presence, values carried along x) instead of tweening
  // marks after the entry, with ticks flowing on the moving scales; the mark tween stays
  // for the entry animation. The same +4 KB applies to the two rows below.
  // 42 → 43 KB (Dec 2026, measured 41.3 → 42.1 KB): the en/ru/kk strings of the histogram,
  // candlestick and timeline charts (every chart ships the shared messages, ~0.4 KB), bar
  // whiskers in the cartesian engine and preset tooltip rows (~0.4 KB). Also the row below
  // (41.6 → 42.4 KB).
  // 43 → 45 KB (Dec 2026, measured 42.1 → 44.3 KB): large data in the cartesian engine (core
  // and `incremental` rows above). Same for the row below (42.4 → 44.6 KB).
  // 45 → 46 KB (Dec 2026, measured 44.3 → 45.0 and 44.6 → 45.2 KB): pluggable renderers.
  // 46 → 47 KB (Dec 2026, measured 45.0 → 45.6 and 45.2 → 45.9 KB): the plugin host every chart carries (two layer slots, merged
  // provider/chart plugins, hover/click/zoom events). The same applies to the row below.
  // +0.4 KB (Dec 2026): the shared en/ru/kk strings of the sunburst, sankey, tree, network
  // and geo charts (accessible names, table and tooltip labels) ship with the messages every
  // chart uses. Same for the row below.
  'app: LineChart (React layer + core it needs)': [use('LineChart', '@startupjafari/charts'), 47],
  'app: AreaChart + BarChart + Sparkline': [
    use('AreaChart, BarChart, Sparkline', '@startupjafari/charts'),
    47,
  ],
  // 75 → 77 KB (Dec 2026, measured +2.1 KB): DrillDown and its en/ru/kk strings.
  // 77 → 82 KB (Dec 2026, measured +4.2 KB): the DrillDown morph between any two charts.
  // 82 → 90 KB (Dec 2026, measured 81.3 → 89.5 KB): histogram, candlestick and timeline /
  // Gantt charts with their core models and strings, and the two aliases.
  // 90 → 93 KB (Dec 2026, measured 89.5 → 91.9 KB): large data (see the rows above).
  // pluggable renderers: +0.7 KB (see the react layer row).
  // 93 → 95 KB (Dec 2026, measured 92.6 → 94.3 KB): the plugin host and the built-in plugins.
  // 95 → 116 KB (Dec 2026, measured 94.3 → 114.3 KB): the five hierarchy, flow, graph and map charts.
  'app: everything from @startupjafari/charts': [all('@startupjafari/charts'), 116],
  // Measured Dec 2026 (gzip): SunburstChart 12.1, SankeyChart 11.0, TreeChart 10.9,
  // NetworkChart 14.2, GeoChart 14.6 KB with the core external (ChartView included in each);
  // the five in one app with the core they need 48.3 KB. Includes the renderer
  // decision and plugin host every ChartView carries.
  'react layer: SunburstChart (core external)': [
    use('SunburstChart', '@startupjafari/charts-react'),
    13,
    CORE_EXTERNAL,
  ],
  'react layer: SankeyChart (core external)': [
    use('SankeyChart', '@startupjafari/charts-react'),
    11,
    CORE_EXTERNAL,
  ],
  'react layer: TreeChart (core external)': [
    use('TreeChart', '@startupjafari/charts-react'),
    11,
    CORE_EXTERNAL,
  ],
  'react layer: NetworkChart (core external)': [
    use('NetworkChart', '@startupjafari/charts-react'),
    15,
    CORE_EXTERNAL,
  ],
  'react layer: GeoChart (core external)': [
    use('GeoChart', '@startupjafari/charts-react'),
    15,
    CORE_EXTERNAL,
  ],
  'app: SunburstChart + SankeyChart + TreeChart + NetworkChart + GeoChart': [
    use('SunburstChart, SankeyChart, TreeChart, NetworkChart, GeoChart', '@startupjafari/charts'),
    50,
  ],
  // Measured 18.9 KB (Dec 2026): the cartesian engine (as LineChart, 18.1 KB) plus the
  // histogram preset (~0.8 KB); the binning itself is in the core. 20 → 21 KB: large data
  // and pluggable renderers in the cartesian engine (measured 20.2 KB); same for candlestick.
  // 21 → 22 KB: the plugin host (measured 20.9 KB; candlestick 21.0 KB).
  'react layer: HistogramChart (core external)': [
    use('HistogramChart', '@startupjafari/charts-react'),
    22,
    CORE_EXTERNAL,
  ],
  // Measured 19.0 KB (Dec 2026): the cartesian engine plus the OHLC preset (tooltip rows,
  // volume bars, events, ~0.9 KB).
  'react layer: CandlestickChart (core external)': [
    use('CandlestickChart', '@startupjafari/charts-react'),
    22,
    CORE_EXTERNAL,
  ],
  // Measured 13.7 KB (Dec 2026): ChartView, axes, grid, legend, zoom gestures and the
  // timeline component (lanes, groups, dependencies, tooltips, table). 15 → 16 KB: renderers
  // and the plugin host (measured 15.0 KB); the app row below 35 → 36 KB (35.3 KB).
  'react layer: TimelineChart + GanttChart (core external)': [
    use('TimelineChart, GanttChart', '@startupjafari/charts-react'),
    16,
    CORE_EXTERNAL,
  ],
  // Measured 33.7 KB (Dec 2026): no cartesian engine, so lighter than a LineChart app.
  'app: TimelineChart (React layer + core it needs)': [
    use('TimelineChart', '@startupjafari/charts'),
    36,
  ],
  // Framework-free mounting (and the base of the Vue/Svelte adapters): createChart plus the
  // on-demand loaders; each chart family is a lazy chunk, not counted here.
  'vanilla: createChart (chart families lazy)': [
    use('createChart', '@startupjafari/charts/vanilla'),
    2,
    CORE_EXTERNAL,
  ],
  'canvas renderer (lazy chunk, core external)': [
    all('@startupjafari/charts-canvas'),
    3,
    ['@startupjafari/charts-core', '@startupjafari/charts-core/internal'],
  ],
  // WebGL2 renderer (Dec 2026, measured 7.4 KB): flattening path sink, stencil fills,
  // instanced capsule strokes and symbols, gradients, shaders (~1 KB), the canvas fallback
  // layer, context-loss handling and the WebGL2 probe. Loaded only by renderer="webgl" (or
  // "auto" on a large scene with a hardware GPU), never part of the initial bundle.
  'webgl renderer (lazy chunk, core + canvas external)': [
    all('@startupjafari/charts-webgl'),
    8,
    [
      '@startupjafari/charts-core',
      '@startupjafari/charts-core/internal',
      '@startupjafari/charts-canvas',
    ],
  ],
  // 4 → 12 KB (Dec 2026, measured 11.5 KB): PDF export (a PDF writer, SVG path/arc/transform
  // parsing, SVG → PDF vector conversion, Helvetica metrics) and JSON export. The module is
  // loaded on demand (`await import('@startupjafari/charts/export')`), never in the main bundle.
  'export module': [all('@startupjafari/charts/export'), 12],
  'themes: tokens only': [
    use('lightTokens, darkTokens, createTheme', '@startupjafari/charts-themes'),
    2,
  ],
};

rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
let failed = false;
const rows = [];
for (const [name, [source, budget, externals = []]] of Object.entries(scenarios)) {
  const id = name.replace(/[^a-z0-9]+/gi, '-');
  const entry = join(tmp, `${id}.js`);
  writeFileSync(entry, `${source}\n`);
  const outDir = join(tmp, id);
  await build({
    root,
    logLevel: 'silent',
    configFile: false,
    build: {
      outDir,
      emptyOutDir: true,
      minify: true,
      modulePreload: false,
      rollupOptions: {
        input: entry,
        external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client', ...externals],
        output: { entryFileNames: 'out.js', chunkFileNames: 'chunk-[name].js' },
      },
    },
  });
  // Lazy chunks are not part of the initial bundle and are not counted here.
  const code = readFileSync(join(outDir, 'out.js'));
  const min = code.length / 1024;
  const gz = gzipSync(code, { level: 9 }).length / 1024;
  const ok = gz <= budget;
  if (!ok) failed = true;
  rows.push({
    scenario: name,
    'min KB': min.toFixed(1),
    'gzip KB': gz.toFixed(1),
    'budget KB': budget,
    status: ok ? 'ok' : 'OVER',
  });
}
console.table(rows);
writeFileSync(join(root, 'benchmarks', 'size.json'), `${JSON.stringify(rows, null, 2)}\n`);
rmSync(tmp, { recursive: true, force: true });
if (failed) {
  console.error('Bundle size budget exceeded.');
  process.exit(1);
}
