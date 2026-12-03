# Jafari Charts — Architecture

> Engineered for performance. Beautiful charts. Zero compromise.

This document explains how the library is built and why. It is the reference for
contributors; the user-facing API lives in the README and the docs site.

## 1. Principles → mechanisms

| Principle                  | How it is enforced                                                                                                                                                                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Performance first          | Pure, memoised layout; one pointer handler per chart throttled to the frame rate; hover state in an external store so only tooltip/crosshair re-render; batched SVG paths; LTTB/min-max downsampling; binary search and k-d tree hit testing; no background work when idle. |
| Beautiful by default       | Validated palette, 2px lines, 4px rounded data ends, surface gaps between stacked marks, hairline grid, value-first tooltips — all defaults, no configuration.                                                                                                              |
| Lightweight                | Zero runtime dependencies in the core; ESM with one output module per source module; `sideEffects: false`; canvas and export are lazy/optional. Budgets checked by `pnpm size`.                                                                                             |
| Zero chart dependencies    | Every scale, tick algorithm, curve, shape, layout and interaction is implemented here.                                                                                                                                                                                      |
| Framework-independent core | `@startupjafari/charts-core` has no React/DOM imports (enforced by ESLint `no-restricted-imports`). Chart _models_ (data → marks) live in the core.                                                                                                                         |
| Accessibility first        | Every chart has a role/name/description, a keyboard model, a live region and a hidden data table; identity never relies on colour alone.                                                                                                                                    |

## 2. Packages

```
@startupjafari/charts            umbrella: React components + selected core/themes exports
├── @startupjafari/charts-react  React adapter: ChartView shell, primitives, 20 chart components, DrillDown
│   ├── @startupjafari/charts-core    math core (no deps)
│   ├── @startupjafari/charts-themes  tokens, light/dark, CSS variables, stylesheet
│   └── @startupjafari/charts-canvas  Canvas 2D renderer (loaded lazily)
└── @startupjafari/charts-export  SVG/PNG/WebP/PDF/CSV/JSON export (separate entry: @startupjafari/charts/export)

@startupjafari/charts-vue        Vue 3 component  ┐ peer dependencies only; both mount the React
@startupjafari/charts-svelte     Svelte action    ┘ charts through @startupjafari/charts/vanilla
```

**Framework adapters without a second renderer.** `createChart(element, chart, props)`
(`@startupjafari/charts-react/vanilla`, re-exported as `@startupjafari/charts/vanilla`) mounts a
chart with `react-dom/client` and returns `{ update, destroy }`; a type name (`'line'`) loads its
chart family on demand, a component is rendered synchronously. It is a subpath, not a package:
it needs nothing beyond React DOM, which `charts-react` already peers on, and a new package
would only add a manifest, a release step and an npm trusted-publisher setup. The Vue component
and the Svelte action are thin wrappers over it and ship as packages so that Vue and Svelte
users install a name they recognise; React and React DOM remain (peer) requirements.

There is deliberately **no `@startupjafari/charts-svg` package yet**: the SVG renderer is
the React layer (React owns the DOM), and everything renderer-independent —
path generation, mark batching, transitions — is already in the core. A separate
package would only make sense for a framework-free SVG string renderer
(server-side images, Vue/Svelte adapters); see ROADMAP "After 1.0".

The core has two entries. `@startupjafari/charts-core` is the public API, an explicit
list of names (scales, ticks, geometry, curves, easing, formatting, data utilities,
algorithms, colour, marks, the store and the types the React API exposes); the umbrella
`@startupjafari/charts/core` re-exports exactly that. The engine internals that
`charts-react` and `charts-canvas` share (chart models, layout, motion, tick flow,
transitions, zoom and scheduling glue) come from `@startupjafari/charts-core/internal`,
which is outside semver. New core code that only the engine uses goes into
`internal.ts` with an `@internal` tag; a public declaration must never reference it.

Workspace packages resolve each other's **TypeScript sources** in development
through the custom export condition `@startupjafari/source` (see `tsconfig.base.json`
`customConditions`, `vitest.config.ts`, the site's `vite.config.ts`). No build is
needed to test or develop. Published manifests (`publishConfig.exports`) expose
only `dist`.

## 3. Data flow

```
data (T[]) ──► columns (Float64Array per field, NaN = gap, sorted by x)
           ──► chart model (core: pure function of data + size + options)
                 • frame: plot rect, scales, axis ticks (deterministic, no DOM)
                 • marks: rect | arc | line | area | symbol | polygon | rule
                 • labels: text marks
                 • queries: hitTest, point, bandRect …
           ──► adapter (react: tooltip rows, keyboard moves, active marks)
           ──► ChartView (react): layers + interaction + a11y
                 • SVG renderer: SeriesLayer (batched <path>s), or
                 • Canvas renderer: same marks via the same PathSink geometry
```

### Scene model

All data is drawn as **marks** (`core/src/scene/marks.ts`). Geometry generators
write to a `PathSink` interface implemented by both an SVG path-string builder
and the native `CanvasRenderingContext2D`, so SVG and Canvas share 100% of the
geometry code. Marks carry `series`/`index` for hit testing and accessibility and
an optional `enter` state used by transitions.

`batchMarks` merges consecutive same-style marks into one path: a 365-bar chart is
one `<path>` per series. Hit testing is mathematical (band inversion, binary
search, k-d tree, angle tests), so no per-mark DOM node is needed.

### Layout without the DOM

Axis margins, label thinning and truncation use `estimateTextWidth`, a
deterministic per-character width table. It never reads the DOM, so server and
client compute identical layouts (no hydration mismatch) and no forced reflow
happens during render. Errors are a few pixels and err on the wide side.

## 4. React layer

`ChartView` is the single shell used by every chart. It owns:

- **Layers** (separate elements): underlay SVG (band cursor) → static data layer
  (SVG `jc-static` or canvas) → interactive SVG (active marks, labels, axes,
  children, crosshair, brush). Measured: when data and hover shared one SVG,
  every hover repainted all data marks (scatter, 10k points: 48 ms per frame;
  100k: 559 ms). Separate layers — promoted to compositor layers above 1 000
  marks, with "dim everything" as a layer opacity — bring hover back to one
  frame (16.6 ms) at both sizes.

- **Interaction**: one `pointermove` handler on the surface, coalesced with
  `requestAnimationFrame` (`frameThrottle`); touch keeps the tooltip after the
  finger lifts; keyboard navigation (arrows, Home/End, Enter, Escape, +/−/0 for zoom).
- **State**: fast-changing state (`active`, `pointer`, `highlight`, `brush`) lives in
  a per-chart store (`core/interaction/store.ts`) read with
  `useSyncExternalStore` selectors. Moving the mouse re-renders only the tooltip
  content (when the active item changes), the crosshair and the active marks. The
  tooltip _position_ is applied directly to its style (no React render).
- **Zoom & brush**: one gesture implementation (`internal/useZoomGestures`) over
  abstract axes in domain units — continuous x (cartesian), both axes (scatter, log in
  decades) and category windows (bars; band i spans [i, i + 1], fractional steps
  accumulate into whole categories). The core lays out only the visible window
  (`x.range`, scatter `domain`), so ticks, bars and hit testing re-layout to fill the plot.
- **Controlled/uncontrolled** `activeIndex`, `hiddenSeries`, `xDomain`/`yDomain`,
  `categoryRange`, `activeDate`, `drilldownPath`.
- **States**: empty, loading (keeps the previous render dimmed — no skeleton flash),
  error with retry.
- **A11y**: `role="figure"`, a focusable `role="img"` surface with a label and a
  description, a polite live region for keyboard navigation, a hidden data table.

Chart components are thin presets: e.g. `LineChart` = `CartesianChart` with
`type: 'line'`. All bar variants, areas, combo, waterfall and sparkline share the
cartesian engine; pie/donut/gauge/radial progress share the polar engine.

### Sizing and SSR

Width comes from one shared `ResizeObserver` (one observer for every chart on the
page), measured once synchronously before first paint. On the server the chart
renders at `initialWidth` (default 640) so HTML is meaningful; hydration renders the
same markup, then re-lays out at the measured width. IDs come from `useId`
(stable across server/client, unique per chart → unique gradient/clip ids).

### Animation

Cartesian charts (line, area, bar and their stacked, grouped and combo forms) animate
their **parameters**, not their marks: the x domain, the value domains, each series'
presence and, after a data change, the values themselves. At every frame the scene is
laid out again from the parameters as they are at that frame, so points keep their x
while the view moves and axes move with the data.

- Every parameter is a core `Motion`: a redirectable, additive animation. A new target
  adds a segment (the jump between the old and the new target, eased away over the
  duration) on top of the running ones, so a redirect never jumps and keeps its momentum;
  a target moved every frame (a drag) draws one smooth curve. Log domains move in log10
  space. Segments start at the next frame stamp: renders never read the clock.
- x follows the pointer: drag pans, pinches, trackpad pans and streaming wheel zoom set
  the domain without animation; presets, buttons, keys and stepped wheel zoom animate it.
  The value axes always glide to the visible data.
- `CartesianSpec.view` carries the drawn domains (and label column widths, so the plot
  edge glides when the value labels change width); tick values and margins come from the
  settled domains (`AxisSpec.tickDomain`), positions from the drawn scale. A `TickFlow`
  per axis keeps ticks by value: they ride the moving scale, new ones fade in, old ones
  fade out (`AxisTick.opacity`).
- Hidden series fade (`CartesianSeriesSpec.presence`): a stacked layer collapses and the
  layers above settle, a grouped bar slot narrows and its neighbours widen; a fading
  series is drawn but takes no part in domains, hit tests or labels.
- New data morphs point by point along x (`carryValues`/`carryCategories`): a window
  shifted by one point keeps every shared value, so a live line slides instead of each
  point taking its neighbour's value.

`useAnimatedModel` drives this with one `requestAnimationFrame` at a time while anything
moves (`useFrameClock`); a settled chart schedules no frames. The same skips as before
apply (reduced motion, hydration, resizes, scenes above 4 000 points): the chart then
jumps to the target.

Other charts keep `useMarkTransition`: one tween per data change (default 200 ms,
cubic-out) interpolating marks matched by key (enter from `enter` state, exit back to
it); `ChartView`'s `morphKey` limits it to changes of that key (scatter: data and shown
groups, so zoom and pan draw at once). Transitions are skipped for size changes, for
scenes above 4 000 points, when the user prefers reduced motion, and during hydration.
A finished tween schedules no further frames; pending frames are cancelled on unmount.

**Drill-down morph.** `DrillDown` provides a `DrillSceneContext` around each level;
`ChartView` (so every chart) publishes its settled scene marks, the element they are
drawn in and its active item's marks. Nothing chart-specific is involved: before a level
change the drill-down flattens the scene into outlines through `drawMark` (curves, arcs,
symbols; strokes become ribbons), finds the clicked shape by the pointer (or the active
item, or the datum index), and remembers a point inside it. When the next chart has
published its scene, the shape is cut into one piece per mark (arcs by angle, rects by
side, anything else in bands), each outline is resampled evenly in its own unit box (a
thin bar's corners meet a wide bar's corners) and rotated to the best start, and an
overlay `<svg>` tweens the pieces frame by frame while `[data-jc-morph]` hides the real
data layers; at the end the overlay is cleared and the chart shows. Going up gathers the
marks into the shape under the remembered point. A level that does not publish a scene
in 450 ms (no chart, loading) zooms instead.

### Plugins

A `ChartPlugin` (`plugins` prop of every chart and of `ChartProvider`) contributes React
components to two slots of `ChartView` — an SVG layer before the data layers (background) and
an SVG + HTML layer after the interactive surface (foreground) — and observes interaction:
hover from the interaction store, clicks and Enter/Space from native listeners on the layers
element (hit-tested with the adapter, as `ChartView` does), zoom from `useZoomGestures`, which
reports every domain it sets to a per-store channel. Layers render inside the chart context,
so they use `useChart()`; their SVG is part of exports. Charts without plugins render nothing
extra. The API is `@experimental` (outside semver) until a 1.x release declares it stable.

## 5. Theming

Tokens (`themes/src/tokens.ts`) are the single source of truth for both the CSS
stylesheet (`styles.css`, also injected at runtime) and JS theme objects.

`theme="auto"` follows **the host application**, not the OS:

1. a `.dark` / `[data-theme=dark]` ancestor (Tailwind, next-themes) → dark;
2. otherwise the app's `color-scheme` through CSS `light-dark()` (next-themes sets it);
3. an app that declares no dark support stays light even when the OS is dark.

`theme="light" | "dark"` forces a mode; `createTheme()` overrides tokens inline
(and per mode through a scoped style element). Canvas resolves colours through a
hidden probe element, so it uses exactly the colours CSS computes (including
`light-dark()` and `color-mix()`).

The categorical palette order was validated for colour-vision deficiency
(adjacent-pair OKLab ΔE ≥ 8 under protan/deutan simulation) in both modes; dark
mode uses darker steps of the same hues.

## 6. Localisation

Numbers and dates go through `Intl` with cached formatters. Some browsers ship a
trimmed ICU: Chromium builds report `kk` as supported but print dates as
"M09 3" and English separators. `lacksIntlData()` detects such locales once and
switches Kazakh to built-in CLDR data (`formatting/locale-data.ts`); its output is
tested against Node's full-ICU `kk` output for every month, weekday and option
set charts use. Other unsupported locales fall back to English.

## 7. Renderer choice

Measured (benchmarks/results): with mark batching, SVG is as fast or faster than
Canvas for bar charts up to 10 000 bars and for line/area charts at any input
size (downsampling keeps the drawn points at ~2 per pixel). `renderer="auto"`
therefore keeps those on SVG; chart types whose marks cannot be reduced (large
scatter plots) set a per-chart `canvasThreshold` from their own benchmarks.
Canvas batches are flushed every 64 subpaths: Chromium's `closePath()` slows
down with the number of closed subpaths already in the path (10 000 bars: 1 s →
70 ms; 20 000 points: 172 → 107 ms).

## 8. Synchronised charts

`syncId` connects charts through a tiny in-memory channel per group: the active
x value (timestamp or category label) is published by the chart under the
pointer/keyboard and resolved by the others with a binary search; a chart whose
range does not contain the value shows nothing.

## 9. Packaging for React Server Components

Measured with a Next.js 15 production build (LineChart + DonutChart imported in a
Server Component): a `"use client"` barrel made the whole package one client
boundary (every chart shipped, 69.5 KB route JS), and Next's barrel optimisation
does not follow a re-export into another package's full barrel. Therefore:

- component modules carry `"use client"`; barrels (`index.js`, `entries/*`) do not;
- `@startupjafari/charts-react` exposes one entry per chart family (subpath exports);
- `@startupjafari/charts` re-exports those family entries.

With `optimizePackageImports: ['@startupjafari/charts']` the route ships 41 KB and no
unused chart code; without it, 74 KB (documented in the README).

## 10. Decisions log

| Decision                                             | Reason                                                                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 5.9 (not 7.0)                             | typescript-eslint supports `< 6.1`; StudentHub uses 5.9.                                                                   |
| Node 24 for development (`.nvmrc`)                   | Vitest 5 and jsdom 31 require Node ≥ 22; StudentHub requires ≥ 24. Global nvm default untouched.                           |
| No Turborepo                                         | Eight packages build in < 10 s with `pnpm -r` topological order; caching adds a dependency without measurable benefit yet. |
| Vite library mode + `tsc` declarations               | Transparent, no extra bundler; `preserveModules` keeps tree shaking precise.                                               |
| `"use client"` banner on React output                | Next.js App Router can import charts from server components.                                                               |
| Styles auto-injected (React 19 `<style precedence>`) | Zero-config; deduplicated and SSR-safe. `injectStyles={false}` + `styles.css` for strict CSP.                              |
| Category axis for bar charts over dates              | Bars need bands; dates are labelled with an inferred format and thinned.                                                   |
| `includeZero: 'auto'` for lines                      | Counts start at zero; prices/temperatures zoom to their range.                                                             |
| No dual axis by default                              | Secondary axis only when a series opts in (`axis: 'right'`, Combo chart).                                                  |
| Tooltips enhance, never gate                         | Every value is also in the data table / keyboard announcements.                                                            |
| Cartesian motion animates parameters, not marks      | A drag follows the pointer; axes and stacks stay consistent every frame; redirects keep momentum (Telegram-like feel).     |
| Drill-down morph on the scene model, not per chart   | One implementation for all 20 charts; charts only publish their marks, so new charts morph for free.                       |
| Vue/Svelte adapters mount the React charts           | One implementation to test and size; a second (string) renderer would duplicate interaction, a11y and motion code.         |
| PDF export converts the exported SVG to PDF vectors  | No dependency; Helvetica covers Latin text, other scripts are embedded as high-resolution images per text element.         |
