# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/): from 1.0.0 on, a breaking change to the public
API comes only with a new major version and is listed under "Changed" or "Removed" with a
migration note.

## [Unreleased]

### Development

- `deploy.sh` in the repository root is the single entry point for running the project:
  `up`/`down`/`restart`/`status`/`logs`/`reset` for the docs site (`docs`, default) and
  Storybook (`storybook`) as background dev servers with configurable ports
  (`DEPLOY_PORT_DOCS`, `DEPLOY_PORT_STORYBOOK`), plus `doctor`, `config`, `build`, `test`
  (`--e2e`, `--visual` in the pinned Playwright image) and `switch <ref>`. Settings come
  from `deploy.env` (see `deploy.env.example`) and `DEPLOY_*` variables; state lives in
  `.deploy/`. `server`, `seed` and `unseed` exit with code 2: the project has no server
  form and no runtime data. The packages are unchanged.
- Removed `scripts/e2e-docker.sh` (now `./deploy.sh test --e2e` / `--visual`; the
  `test:visual*` and `test:e2e:all` package scripts call it) and the root `dev`,
  `dev:docs` and `storybook` package scripts (now `./deploy.sh up [docs|storybook]`).

### Documentation

- The sample data of the docs site, the playground and Storybook names only invented
  organisations: the real universities and browser brands (with made-up figures) are
  replaced by fictional universities and traffic sources. Temperatures, user growth and
  the Storybook series have realistic noise, seasonality and weekend dips.

## [1.0.0] - 2026-12-04

The first stable release. From this version on the public API follows Semantic
Versioning (see the README). Code that uses the charts, the components and the
documented core utilities keeps working after the upgrade from 0.1.0. A few documented
changes can affect other code, each with a migration note:

- **Engine internals moved** (see "Changed" → "Packages"): `@startupjafari/charts-core`
  (and `@startupjafari/charts/core`) now export an explicit public API. Chart models
  such as `buildPieModel`, layout helpers and the other `@internal` names come from
  `@startupjafari/charts-core/internal`, which has no stability promise.
- **Small type-level changes** (see "Changed" → "Types"): `DURATION`, `lightTheme` and
  `darkTheme` are read-only, and the unused type `Orientation` is removed. Only code
  that wrote into these constants or imported `Orientation` needs a change.
- **Deprecations** (see "Deprecated"): `texts` on `FunnelChart` / `TreemapChart`,
  `lightTheme` / `darkTheme` and `TreemapChart onDrilldown` keep working in 1.x and are
  removed in 2.0.

What else to expect:

- Cartesian charts now animate zoom, pan, new data and hidden series differently (see
  "Changed"); the `animation` prop and its options are unchanged, and
  `animation={false}` still turns every animation off.
- Type-level note: `ChartMessages` gained required strings (`drilldown`, `drillLevel` and
  the texts of the new chart types: `count`, `range`, `open`, `high`, `low`, `close`,
  `volume`, `task`, `duration`, `progress`, `dependsOn`). Overrides passed to `messages` or
  `ChartProvider` are `Partial` and need no change; only a variable you typed as a complete
  `ChartMessages` (for example a locale of your own) must add them.
- Type-level note: `ChartInstance.renderer` (from `useChart()`) is now
  `'svg' | 'canvas' | 'webgl' | (string & {})`; a `switch` that was exhaustive over
  `'svg' | 'canvas'` needs a default branch.

### Added

#### Charts (`@startupjafari/charts`, `@startupjafari/charts-react`)

- `DrillDown`: drill-down between charts. Clicking an item shows its children as the
  next level, drawn by `render` with any chart (spread `{...level.drill}` into it to wire
  the clicks and the loading and error states), to any depth. Breadcrumbs, a back button
  and Backspace go back up; children are nested in the data or loaded on demand
  (`loadChildren`, `isLeaf`, with retry); the path is controlled (`path` /
  `onPathChange`) or uncontrolled (`defaultPath`); `onLeafClick` for items without
  children; focus and a live region follow the level. Also available as the
  `@startupjafari/charts-react/drilldown` subpath.
- `DrillDown` morph (`transition`, default `"morph"`): the clicked shape is cut into one
  piece per mark of the next level (slices into thinner slices, bars into thinner bars,
  a slice into bars) and each piece flows into its mark, changing colour on the way;
  going up, the marks gather back into the shape they came from. Works with every chart
  of the library, with no chart-specific code. Levels without a chart, still loading, or
  with more than 400 marks use `"zoom"` (the next level grows out of the clicked point).
- `ChartView` `morphKey`: marks tween only when this key changes (for custom charts built
  on `ChartView`).
- Messages `drilldown` and `drillLevel` in en, ru and kk.

#### Core (`@startupjafari/charts-core`)

- `AxisTick.opacity` and `CartesianFrame.labelWidths` (public types the React layer
  exposes): the opacity of a flowing tick and the measured label column widths.
- `@startupjafari/charts-core/internal`: the engine internals the sibling packages share,
  **with no stability promise** (outside Semantic Versioning, may change in any release).
  The motion engine of this release lives there and is not public API: `createMotion` /
  `createDomainMotion` (redirectable, additive animation that keeps its momentum when the
  target changes mid-way), `createTickFlow` (axis ticks that ride a moving scale and fade
  in and out), `carryValues` / `carryCategories` (match previous values to new data by x
  or by label), `cartesianDomains(spec)`, `CartesianSpec.view`, `AxisSpec.tickDomain`,
  `CartesianSeriesSpec.presence` and `FrameOptions.labelWidths`.

#### Themes (`@startupjafari/charts-themes`)

- `lightTokens` / `darkTokens`: the default token values under names that say what they
  are (tokens, not a `Theme`), typed `Readonly<ThemeTokens>`. They replace `lightTheme` /
  `darkTheme` (see "Deprecated"); also exported from `@startupjafari/charts`.

#### Documentation site and playground

- Drill-down page with six examples, among them "Any chart at any level".
- Kazakh (`#/kk/…`) as a third site language next to English and Russian, with browser
  language detection; the playground interface is available in English, Russian and
  Kazakh too.
- The "Motion" playground scene: zoom presets and drag, live data, new data, hiding
  stacked and grouped series, a category window.
- "Upgrading from 0.1" section on the Installation page.

#### Tooling

- Release workflow: pushing a `vX.Y.Z` tag checks the versions, runs
  `pnpm release:check`, publishes the packages to npm with provenance and creates the
  GitHub release from this changelog.

#### More charts, renderers, export, plugins and adapters

- `HistogramChart`: bins raw values (numbers, or rows with `valueKey` / `series`) in the core —
  Sturges (default), Freedman–Diaconis, Scott, a bin count with round widths, or explicit
  edges — with `normalize` (`count`, `percent`, `density`), `domain`, `stacked` and
  `binFormatter`. A preset of the cartesian bar engine (tooltips, keyboard, zoom, data table).
- `CandlestickChart`: open/high/low/close candles with wicks in the theme's `positive` /
  `negative` colours (`colors` overrides), optional `volumeKey` bars, OHLC tooltips and data
  table, and events with `open`, `high`, `low`, `close`, `volume`. A preset of the cartesian bar
  engine on a time (band) axis: zoom, pan, brush and `syncId` work as in `BarChart`.
- `TimelineChart` and `GanttChart` (subpath `@startupjafari/charts-react/timeline`): tasks from
  `startKey` to `endKey` on a time axis, in lanes (`laneKey`, overlapping items stack inside a
  lane) or one row per task (Gantt), milestones, `progressKey`, dependency arrows
  (`idKey` + `dependenciesKey`), groups with a legend, time-axis zoom, pan and brush, keyboard
  navigation, tooltips and a data table. Laid out on the shared cartesian frame.
- `ColumnChart` (the vertical `BarChart`) and `BubbleChart` (a `ScatterChart` with a required
  `sizeKey`): thin, documented aliases with the same engines.
- Cartesian engine: bar series can carry whiskers (candlestick wicks, error bars) that are
  drawn behind the bars and included in the value domain.
- `ChartMessages`: `count`, `range`, `open`, `high`, `low`, `close`, `volume`, `task`,
  `duration`, `progress`, `dependsOn` (en/ru/kk) and the localised names of the new chart
  types. Type-level note: a complete custom `ChartMessages` object needs the new keys; the
  `messages` prop takes `Partial<ChartMessages>`.
- Docs: Histogram, Candlestick and Timeline & Gantt pages (en/ru/kk) with examples; the Bar
  and Scatter pages mention `ColumnChart` and `BubbleChart`.
- `incremental` prop on cartesian charts (line, area, bar, combo, sparkline …) for live
  data: when `data` only grows at the end (rows may also leave its start) and rows already
  passed never change, each update reads only the new rows — appending N rows to M costs
  O(N) instead of O(M). Anything else is read in full, as before. The Motion playground's
  live chart uses it.

- `renderer="webgl"`: a WebGL2 renderer in the new lazily loaded package
  `@startupjafari/charts-webgl`. Lines, areas, bars, arcs, polygons and symbol batches are
  drawn on the GPU from typed arrays (stencil fills with nonzero winding, instanced
  capsule strokes with round joins, instanced symbols, linear gradients up to eight
  stops), with GPU buffers reused between frames, HiDPI, clipping and context-loss
  handling. Marks it cannot draw are painted by a Canvas 2D layer in paint order, so the
  output is always complete; without WebGL2, when creation fails or after a lost context
  the chart switches to `'canvas'`.
- Custom renderers: `renderer` (chart prop and `ChartProvider` option) also accepts a
  `RendererModule` (`{ name, isSupported, create }`) whose renderer implements
  `MarkRenderer` (`resize`, `render`, `clear`, `destroy`). Both types come from
  `@startupjafari/charts-canvas` and are re-exported (as types) by `@startupjafari/charts`.
  The built-in modules are `canvasRenderer` (`@startupjafari/charts-canvas`) and
  `webglRenderer` (`@startupjafari/charts-webgl`, pass it to skip the lazy load). New type
  `RendererInput`.
- `renderer="auto"` also picks WebGL above `WEBGL_THRESHOLD` (50 000) points when the
  GPU is hardware-accelerated (software rasterisers keep canvas); `ChartView` takes
  `webglThreshold`.
- The chart root shows the renderer in use and why: `data-jc-renderer`
  (`svg`/`canvas`/`webgl`/custom name) and `data-jc-renderer-reason` (`requested`,
  `auto`, `auto:no-gpu`, `fallback:unsupported|create-failed|context-lost`).
- `CanvasRenderer.destroy()` (the `MarkRenderer` contract); `CanvasMarks` takes
  `renderer` and `onFallback`.
- Docs: WebGL in the renderer props, the speed test and the playground.

- **PDF export** (`format: 'pdf'`, `chartToPdf`, `toPdfBlob`): a dependency-free PDF 1.4
  writer that draws the chart's SVG as vector paths and text (Helvetica), on A4, A3,
  letter, legal, a custom page or `fit`, with orientation (`auto` by default), margins, a
  title and author. Text the standard PDF fonts cannot show (Cyrillic, CJK…) is embedded
  as a sharp image of that text; canvas-rendered charts are embedded as images;
  `mode: 'raster'` embeds the whole chart as one image.
- **JSON export** (`format: 'json'`, `toJson`, `toJsonBlob`, `chartJson`): the rows with
  column types and the series metadata (key, label, colour, hidden) read from the chart,
  plus title, timestamp and your own `meta`.
- **Plugins** (`@experimental`): `plugins` on every chart and on `ChartProvider`. A plugin
  adds SVG layers under (`background`) or over (`foreground`) the data and an `html`
  layer, with `useChart()` access, and observes `onHover`, `onClick` (pointer and
  keyboard) and `onZoom`. Built-in: `watermarkPlugin`, `thresholdBandPlugin`,
  `eventMarkersPlugin`; `definePlugin` for your own. Also at
  `@startupjafari/charts/react/plugins`.
- **Framework-agnostic mounting** (`@experimental`): `createChart(element, Chart | type,
props)` → `{ update, destroy, ready }` at `@startupjafari/charts/vanilla` (and
  `@startupjafari/charts-react/vanilla`); a type name such as `'line'` loads its chart
  family on demand.
- `createChart` also accepts `column`, `bubble`, `histogram`, `candlestick`, `timeline`,
  `gantt`, `sunburst`, `sankey`, `tree`, `network` and `geo` (31 type names in
  `CHART_TYPES`).
- **`@startupjafari/charts-vue`**: a Vue 3 `<JafariChart>` component, and
  **`@startupjafari/charts-svelte`**: a `use:chart` action. Both mount the React
  implementation through `createChart` (React and React DOM are peer dependencies); they
  add no second renderer.
- Docs: Export, Plugins and "Vue, Svelte & vanilla JS" pages (en/ru/kk); PDF and JSON in
  the export scene.
- **`SunburstChart`** (`/sunburst`): a hierarchy as rings of arcs, from the same data as
  `TreemapChart` (nodes or flat rows). Click an arc to zoom into it (the arcs morph to
  their new angles); the centre, Backspace or the breadcrumb zoom out; controlled with
  `drilldownPath`. Labels run along the radius or across wide arcs; the centre shows the
  total or the hovered arc. It publishes its marks to `DrillDown` like every chart.
- **`SankeyChart`** (`/sankey`): flows as bands between nodes. Columns follow the longest
  path, nodes are placed by iterative relaxation, flows that close a cycle are left out;
  horizontal or vertical, source / target / gradient / custom band colours.
- **`TreeChart`** (`/tree`): a tidy tree (Buchheim's linear-time Reingold–Tilford),
  horizontal, vertical or radial, with curved, straight or elbow links. Parents collapse
  and expand on click or Enter (controlled with `collapsed`, or `defaultCollapsedDepth`).
- **`NetworkChart`** (`/network`): a force-directed graph computed in the core —
  deterministic (seeded start, fixed step budget), exact repulsion up to 256 nodes and a
  Barnes–Hut quadtree above, collision. Drag nodes (they stay pinned and the graph
  settles), zoom and pan; groups with a legend; sizes and widths by value.
- **`GeoChart`** (`/geo`): choropleth of user-supplied GeoJSON plus a point / bubble
  layer. Projections in the core — `equalEarth` (default), `equirectangular`, `mercator`
  and `albers` (centred on the data) — fitted to the features or to `fit`, with
  antimeridian cutting, holes and multipolygons. Colour steps as in the heatmap; zoom and
  pan. No map data is bundled; the docs examples use Natural Earth (public domain).
- Every new chart has a tooltip, keyboard navigation, an accessible data table, en/ru/kk
  texts (`from`, `to`, `incoming`, `outgoing`, `connections`, `expanded`, `collapsed` are
  new optional `ChartMessages` strings), light and dark themes, server rendering and both
  renderers. GeoJSON types (`GeoFeature`, `GeoFeatureCollection`, `GeoGeometry`,
  `GeoBounds`, `GeoProjectionName`, `GeoPosition`) are exported from the core.
- Polygon marks may hold several rings (separated by a non-finite point), drawn with the
  nonzero rule, so a region with islands and holes is one mark.

- Benchmark Lab (`pnpm bench:compare`, `benchmarks/compare/`): the same seeded scenarios
  (line, area, bar, scatter; 1 k–1 M points; single chart and 24-chart dashboards) through
  the public APIs of Jafari Charts, Chart.js, ECharts and uPlot in one Playwright container —
  first render, data update, pan/zoom and live-append FPS, main-thread time, memory, leaks
  and bundle size — with an optional no-GPU and CPU-throttled matrix. `COMPARE.md` lists
  where Jafari loses, generated from the numbers. `pnpm bench:targets` checks the
  project's performance targets and exits non-zero when one fails.

### Changed

#### Charts

- Cartesian charts (line, area, bar and their stacked, grouped and combo forms) animate
  the view instead of the drawn shapes. Drag, pinch and trackpad pans move x with the
  pointer while the value axis glides to the visible data; presets, buttons and keys
  animate both axes. Animations are redirected without restarting, so quick successive
  changes keep their momentum. Axis ticks ride the moving scale and fade in and out
  instead of jumping. A hidden series fades out while its stacked layer collapses or its
  bar slot narrows, and the axis rescales with it. New data moves point by point along
  x, so a live window slides instead of every point taking its neighbour's value. The
  `animation={{ duration, easing }}` prop is unchanged.
- Scatter charts draw zoom and pan at once; points still morph when the data or the
  shown groups change.
- The treemap's breadcrumbs are shared with `DrillDown` (same markup and styles).
- Bundle sizes (`pnpm size`, gzip, consumer build): `LineChart` with everything it needs
  41.3 KB (0.1.0: 37.6 KB), everything from `@startupjafari/charts` 81.3 KB (0.1.0:
  71.0 KB); `DrillDown` alone is 8.0 KB with the core external.

#### Packages

- **Breaking (engine internals only):** `@startupjafari/charts-core` (and
  `@startupjafari/charts/core`, which re-exports it) now lists its public API explicitly
  instead of re-exporting every module. The 130 engine internals tagged `@internal` moved
  to the new subpath `@startupjafari/charts-core/internal`, which has **no stability
  promise** and is not re-exported by the umbrella package: the chart models
  (`buildCartesianModel`, `buildPieModel`, `buildHeatmapModel`… with their `*Spec` and
  `*Model` types, `computeWaterfall`), the layout helpers (`computeCartesianFrame`,
  `continuousTicks`, `bandTicks`, `pieLayout`, `computePolarFrame`…), mark transitions
  (`transitionMarks`, `interpolateMark`…), scene batching (`batchMarks`, `styleKey`…),
  zoom and scheduling glue (`zoomDomain`, `panDomain`, `frameThrottle`…), the calendar
  and heatmap helpers and the Kazakh ICU fallback (`resolveFormatLocale`…). Scales,
  ticks, geometry, curves, easing, tween, formatting and messages, data utilities,
  algorithms, colour, marks, `drawMark`, the store and the types used by the React API
  (`CartesianFrame`, `AnyScale`, `AxisTick`, `GaugeBand`, `FunnelVariant`,
  `FunnelPercentBase`, `Formatter`, `Mark`…) stay public.

  Migration: import such names from the new subpath, for example
  `import { buildPieModel } from '@startupjafari/charts-core/internal'` instead of
  `from '@startupjafari/charts/core'` (add `@startupjafari/charts-core` as a dependency
  if you used the umbrella). Pin the exact version if you rely on them. Nothing shown in
  the documentation is affected.

- The React peer range is `^18.2.0 || ^19.0.0` (was `>=18.2.0`, which also
  accepted untested future majors); every package declares `engines.node >=18`.
- The React building blocks for new chart types (`ChartView`/`ChartViewProps`,
  `useChartRoot`/`ChartRoot`, `ChartAdapter`, `InteractionState`, `ActiveItem`,
  `SurfaceHandlers`, `SeriesLayer`, `MarkList`, `CanvasMarks`, `TextLabels`,
  `ChartDataTable`/`DataTable`, `useStoreSelector` and `useChart()`'s `adapter`, `store`
  and `frame`) are tagged `@experimental`: they are outside semver until a 1.x release
  declares them stable. The composition API (primitives, provider, hooks, axes, grid,
  tooltip, legend) is stable.

#### Types

- Exported constants are read-only: `DURATION` (core) is
  `Readonly<Record<TimeUnit, number>>`, and `lightTheme` / `darkTheme` (and the new
  `lightTokens` / `darkTokens`) are `Readonly<ThemeTokens>`. Writing into them changed
  every chart globally. **Migration:** reading is unchanged; code that assigned into
  them copies instead, e.g. `createTheme({ grid: '#123456' })` or
  `{ ...lightTokens, grid: '#123456' }`.
- The unused type `Orientation` (core) is removed; no declaration referred to it.
  **Migration:** write the union yourself, `type Orientation = 'vertical' | 'horizontal'`
  (the values of `BarChartProps.layout` and `FunnelChartProps.orientation`).

#### Documentation site and playground

- Redesigned site in StudentHub's look (Tailwind CSS, Inter, StudentHub's buttons,
  selects, segmented tabs and switches) with StudentHub's app shell: a sidebar (brand,
  search button, navigation with collapsible playground scenes) and one full-width sticky
  header of the same height on every page, with the page title, language and theme. Page
  search opens in a dialog (the sidebar button, `/` or Ctrl/⌘+K). A page's own controls
  sit in the page as a toolbar under its lead; sections are listed in the "On this page"
  rail. The chart builder shows the preview beside a sticky settings card (Data,
  Appearance, Behaviour tabs), then metrics and code.
- The playground is no longer a separate app on its own port: its scenes live in the
  documentation site under `#/playground/<scene>` (one dev server: `pnpm dev`); former
  `?scene=` links are redirected.
- Playground scenes format numbers and dates in the site language; the scene's own
  chart-locale select and the `?locale=` parameter are gone.
- The benchmark scene is now the "Speed test", written for visitors: pick a workload
  (four presets or fine-tuning), run one six-step test with its progress shown, and read
  a plain verdict and a graded time for every step. The `window.__bench` harness and the
  `chart`/`points`/`charts`/`renderer` parameters are unchanged.
- The site reads the library version from `@startupjafari/charts`; status notes describe
  the 1.0 stability promise.

#### Large data, renderers and bundle size

- Large line and area charts: only the visible x window is decimated, on a bucket grid that
  stays put while panning, and the result is cached. The default `lttb` method runs on a
  min-max preselection above about 8 points per pixel (MinMaxLTTB), so spikes are never
  dropped; `minmax` keeps the first, lowest, highest and last point of every bucket. Gaps
  stay gaps.
- Faster and leaner large data (measured with `pnpm bench` steps): columns are read in one
  pass over the rows; stacks and value domains are reused across animation frames; value
  extents and decimation reuse their work on pans and appends; unstacked series no longer
  allocate a zero baseline. With 1 M points, replacing the data takes 40–60% less time,
  pans are 2–3× cheaper and the heap is 15–25% smaller; with `incremental`, appending 100
  points to a 1 M-point line takes ~10× less time.
- New data above 250 000 values (positions × series) is drawn at once instead of morphing
  point by point; domains, ticks and series presence still animate.
- Types: `ChartInstance.renderer` (from `useChart()`) is now
  `'svg' | 'canvas' | 'webgl' | (string & {})` — the effective renderer after `'auto'`
  and fallbacks. Code that switches exhaustively over `'svg' | 'canvas'` needs a default
  branch.
- Bundle size: the plugin slots add about 0.7 KB gzip to each chart; the lazily loaded
  export module grows from 2.5 to 11.5 KB with the PDF writer.

### Deprecated

Deprecated names keep working in 1.x and are removed in 2.0.

- `FunnelChart` and `TreemapChart` `texts` (and the `FunnelTexts` / `TreemapTexts`
  types): use `messages` with the same keys, e.g. `texts={{ stage: 'Шаг' }}` becomes
  `messages={{ stage: 'Шаг' }}`. `messages` also works in `ChartProvider`. (`DrillDown`
  never had a released `texts` prop; its strings come from `messages`: `all`, `back`,
  `drilldown`, `drillLevel`.)
- `lightTheme` / `darkTheme`: use `lightTokens` / `darkTokens` (the same objects).
- `TreemapChart` `onDrilldown`: use `onDrilldownPathChange`, which gets the ids that
  `drilldownPath` takes (`name#1` for siblings with equal names). For display names, read
  `path` of the `onClick` event.

### Fixed

- Docs: pressed example buttons keep AA contrast; the top bar and the chart-page tag stay
  inside narrow widths.
- Playground: contrast, landmarks and heading order of the chrome; phone layout of the
  benchmark and overview scenes.
- Tests: the hydration test unmounts its root, so no React work runs after jsdom is torn
  down (a CI failure although every test passed).
- Type declarations resolve with `moduleResolution: "node16"`/`"nodenext"`: relative
  imports in the published `.d.ts` files now carry `.js` extensions (before, TypeScript
  could not follow them and the imported types were lost).
- The npm README of `@startupjafari/charts` links to the changelog, licence and docs on
  GitHub instead of files that are not in the package.
- `PieChart labels={false}` hides the slice labels (it drew them inside, as by default).
- Cartesian presets with per-datum arrays (the Waterfall chart's tops, bases and colours)
  follow the sort order of unsorted time or number x values.

## [0.1.0] - 2026-11-27

First public release.

### Added

- `@startupjafari/charts`: umbrella package — every chart, primitive, theme and the core
  helpers from one import; `@startupjafari/charts/core`, `/themes`, `/export` and
  `/styles.css` subpaths. Per-family entries keep Next.js App Router bundles small
  with `optimizePackageImports: ['@startupjafari/charts']`.
- `@startupjafari/charts-core`: scales (linear, log, time, band, point, ordinal), nice
  ticks, curves, shapes, data processing, LTTB and min-max downsampling, k-d tree,
  treemap layout, number/date formatting in en/ru/kk (with a built-in Kazakh
  fallback for browsers whose ICU lacks `kk`), colour utilities, scene model,
  transitions and pure chart models for every chart type. No React, no DOM.
- `@startupjafari/charts-themes`: design tokens, validated light/dark palettes, CSS
  variables stylesheet, `createTheme`; `theme="auto"` follows the app's
  `color-scheme` and `.dark` / `[data-theme=dark]` ancestors.
- `@startupjafari/charts-react`: 20 chart types on one `ChartView` shell —
  - cartesian: Line, Area, Stacked Area, Bar, Horizontal Bar, Grouped Bar,
    Stacked Bar, Combo, Waterfall, Sparkline;
  - polar: Pie, Donut (centre readout), Radial Progress, Gauge (bands, needle);
  - Heatmap, Calendar Heatmap, Scatter (bubbles), Radar, Funnel, Treemap
    (drill-down).
- Interaction: tooltip, crosshair, legend toggle, keyboard navigation, touch;
  `syncId` (shared crosshair/tooltip across charts), `highlightedSeries`;
  zoom/pan/brush for time, category and scatter axes, calendar range selection,
  with controlled state (`xDomain`, `categoryRange`, `activeDate`,
  `drilldownPath`, …).
- Axes: wrapped category labels (`maxLines`, `maxLabelWidth`), collision-free
  ticks, `integer` value ticks, `yAxis.line`; per-bar colours with
  `SeriesConfig.colorBy`.
- Accessibility: `role="img"` with a generated description, hidden data table,
  live-region announcements, WCAG-checked contrast, reduced motion; messages in
  en/ru/kk, overridable via `messages` or `ChartProvider`.
- `@startupjafari/charts-canvas`: lazily loaded Canvas 2D renderer; `renderer="auto"`
  switches by measured thresholds (scatter: 75 000 points).
- `@startupjafari/charts-export`: SVG, PNG, WebP and CSV export (formula
  neutralisation, BOM for Excel), loaded on demand.
- `useChartCoordinates()` for custom primitives (data values → pixels).
- SSR and hydration support; React 18.2+ and 19.

[Unreleased]: https://github.com/startupjafari/jafari-charts/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/startupjafari/jafari-charts/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/startupjafari/jafari-charts/releases/tag/v0.1.0
