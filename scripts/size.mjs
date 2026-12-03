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
  // 41 → 54 KB (Dec 2026, measured +12.9 KB): sunburst, sankey (layout + relaxation), tidy
  // tree, force layout (Barnes–Hut), network, GeoJSON projections (antimeridian cut, fitting)
  // and the geo model. Each lives in its own module, so only apps using a chart pay for it.
  'core: everything (incl. chart models)': [
    `${all('@startupjafari/charts-core')}\nimport * as i from '@startupjafari/charts-core/internal';\nglobalThis.__jci = i;`,
    54,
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
  // 41 → 48 KB (Dec 2026, measured +7.3 KB): SunburstChart, SankeyChart, TreeChart,
  // NetworkChart (drag, zoom) and GeoChart (choropleth, points, zoom); see their rows.
  'react layer: all components (core external)': [
    all('@startupjafari/charts-react'),
    48,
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
  'app: LineChart (React layer + core it needs)': [use('LineChart', '@startupjafari/charts'), 42],
  // 42 → 43 KB (Dec 2026, measured +0.4 KB, 42.0 KB): the shared en/ru/kk strings of the
  // sunburst, sankey, tree, network and geo charts (accessible names, table and tooltip
  // labels) ship with the messages every chart uses; the LineChart row grew by the same.
  'app: AreaChart + BarChart + Sparkline': [
    use('AreaChart, BarChart, Sparkline', '@startupjafari/charts'),
    43,
  ],
  // 75 → 77 KB (Dec 2026, measured +2.1 KB): DrillDown and its en/ru/kk strings.
  // 77 → 82 KB (Dec 2026, measured +4.2 KB): the DrillDown morph between any two charts.
  // 82 → 102 KB (Dec 2026, measured +19.9 KB): the five hierarchy, flow, graph and map charts.
  'app: everything from @startupjafari/charts': [all('@startupjafari/charts'), 102],
  // Measured Dec 2026 (gzip): SunburstChart 10.9, SankeyChart 9.7, TreeChart 9.6,
  // NetworkChart 12.9, GeoChart 13.3 KB with the core external (ChartView included in each);
  // the five in one app with the core they need 46.5 KB.
  'react layer: SunburstChart (core external)': [
    use('SunburstChart', '@startupjafari/charts-react'),
    12,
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
    14,
    CORE_EXTERNAL,
  ],
  'react layer: GeoChart (core external)': [
    use('GeoChart', '@startupjafari/charts-react'),
    15,
    CORE_EXTERNAL,
  ],
  'app: SunburstChart + SankeyChart + TreeChart + NetworkChart + GeoChart': [
    use('SunburstChart, SankeyChart, TreeChart, NetworkChart, GeoChart', '@startupjafari/charts'),
    48,
  ],
  'canvas renderer (lazy chunk, core external)': [
    all('@startupjafari/charts-canvas'),
    3,
    ['@startupjafari/charts-core', '@startupjafari/charts-core/internal'],
  ],
  'export module': [all('@startupjafari/charts/export'), 4],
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
