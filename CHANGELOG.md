# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/). Until 1.0 a minor version may change
the public API; such changes are listed under "Changed" with a migration note.

## [Unreleased]

### Added

- Core: `createMotion`/`createDomainMotion` (redirectable additive animation with
  momentum), `createTickFlow` (ticks that ride a moving scale and fade in and out),
  `carryValues`/`carryCategories` (match old values to new data by x or label),
  `cartesianDomains(spec)`, `CartesianSpec.view` (drawn domains and label column widths),
  `AxisSpec.tickDomain`, `CartesianSeriesSpec.presence`, `AxisTick.opacity`,
  `FrameOptions.labelWidths` and `CartesianFrame.labelWidths`.
- React: `ChartView` `morphKey` — marks tween only when the key changes.
- `DrillDown`: drill-down between charts — clicking an item shows its children as the
  next level, drawn by `render` with any chart (`{...level.drill}` wires the clicks and
  the loading/error states), to any depth. Breadcrumbs, a back button and Backspace go
  back up; children nested in the data or loaded on demand (`loadChildren`, `isLeaf`,
  with retry); controlled or uncontrolled `path`; `onLeafClick`; the new level grows out
  of the clicked point; focus and a live region follow the level. Also as the
  `@startupjafari/charts-react/drilldown` subpath. New messages `drilldown` and
  `drillLevel` (en/ru/kk). Docs page with six examples.
- `DrillDown` morph (`transition`, default `"morph"`): the clicked shape is cut into one
  piece per mark of the next level (sized like those marks: slices into thinner slices,
  bars into thinner bars) and each piece flows into its mark, changing colour on the way;
  going up the marks gather back into the shape they came from. Works with every chart:
  charts publish their scene to the drill-down around them (`ChartView`), and the morph
  runs on the scene marks flattened to outlines. The other marks drift away and fade;
  levels without a chart, still loading, or over 400 marks fall back to `"zoom"` (the
  previous transition). A level morphing in skips its own entry animation. Docs example
  “Any chart at any level”.
- Playground: the “Motion” scene — zoom presets and drag, live data, new data, hiding
  stacked and grouped series, a category window.

### Changed

- Cartesian charts animate the view instead of the drawn shapes: drag, pinch and
  trackpad pans move x with the pointer while the value axis glides to the visible data;
  presets and keys animate both axes. Animations are redirected without restarting, so
  quick successive changes keep their momentum. Axis ticks ride the moving scale and fade
  in and out instead of jumping. A hidden series fades out while its stacked layer
  collapses or its bar slot narrows, and the axis rescales with it. New data moves point
  by point along x, so a live window slides instead of every point taking its
  neighbour's value. The `animation={{ duration, easing }}` prop is unchanged.
- Scatter charts draw zoom and pan at once; points still morph on data changes.

- Site: the playground is no longer a separate app on its own port. Its scenes live in
  the documentation site under `#/playground/<scene>` (one dev server: `pnpm dev`);
  former `?scene=` links are redirected. The e2e, visual and benchmark suites open the
  scenes there.
- Site: StudentHub's app shell — the sidebar (brand, search button, navigation with
  collapsible playground scenes) and one full-width sticky site header of the same height
  on every page: the page title and its context, and the language and theme at the right
  end. Page search opens in a dialog (the sidebar button, `/` or Ctrl/⌘+K; arrows and
  Enter). A page's own controls sit in the page as a toolbar under its lead; sections are
  listed in the “On this page” rail (examples and performance included) instead of
  in-page chips. Centred footer, balanced card grids, and a chart builder with the
  preview beside a sticky settings card (Data, Appearance, Behaviour tabs), then metrics
  and code.
- Playground scenes: charts format numbers and dates in the site language; the scene's
  own chart-locale select and the `?locale=` parameter are gone.
- The benchmark scene is now the “Speed test”, written for visitors: pick a workload
  (four presets or fine-tuning), run one six-step test with its progress shown, and read
  a plain verdict and a graded time for every step. Single steps stay one click away;
  the `window.__bench` harness and the `chart`/`points`/`charts`/`renderer` parameters
  are unchanged.
- Packages: the React peer range is `^18.2.0 || ^19.0.0` (was `>=18.2.0`, which also
  accepted untested future majors); every package declares `engines.node >=18`.

### Fixed

- Type declarations resolve with `moduleResolution: "node16"`/`"nodenext"`: relative
  imports in the published `.d.ts` files now carry `.js` extensions (before, TypeScript
  could not follow them and the imported types were lost).
- The npm README of `@startupjafari/charts` links to the changelog, licence and docs on
  GitHub instead of files that are not in the package.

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

[Unreleased]: https://github.com/startupjafari/jafari-charts/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/startupjafari/jafari-charts/releases/tag/v0.1.0
