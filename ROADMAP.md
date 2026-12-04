# Jafari Charts — Roadmap

Status legend: ✅ done · 🔄 in progress · ⏳ planned

**1.0.0 (2026-12-04)** delivers Phases 1–6 and 8–9 below: 31 chart types plus `DrillDown`,
SVG, Canvas and WebGL renderers, themes, export (including PDF and JSON), plugins, Vue and
Svelte adapters, en/ru/kk, accessibility, SSR, and the documentation site with the
playground. From 1.0 the public API follows Semantic
Versioning (see the README). Phase 7 (StudentHub) is outside this repository; what is
left after 1.0 is listed under "After 1.0".

Each phase is "done" only when **all** of its criteria hold and `pnpm check`
(lint, typecheck, unit/component/SSR tests, build, bundle budgets, pack check)
passes.

## Phase 1 — Foundation ✅

- Monorepo (pnpm workspaces), strict TypeScript, ESLint, Prettier, Vitest projects.
- Math core: scales (linear, log, time, band, point, ordinal), nice ticks, time ticks,
  path builder, curves (linear, monotone, step ×3), shapes (lines with gaps, areas,
  rounded rects, annular sectors with corner radius and gaps, symbols), data
  (coercion, columns, stacking, shares, LTTB, min-max), algorithms (binary search,
  k-d tree, squarified treemap), interaction (store, frame throttle, zoom math),
  formatting (Intl numbers/dates, en/ru/kk messages, text measurement), colour.
- SVG renderer: scene marks, batching, gradients with unique ids, layers.
- Theme system: tokens → CSS variables, light/dark/auto, `createTheme`.
- Basic documentation: README, ARCHITECTURE, DEVELOPMENT, ROADMAP.

**Done criteria:** core has zero runtime dependencies and no React/DOM imports
(lint-enforced); every core module has unit tests including edge cases (empty,
equal, zero, negative, NaN, huge values); packages build to ESM + `.d.ts`; base
core ≤ 15 KB gzip.

## Phase 2 — Core charts ✅

Line, Area, Bar, Horizontal Bar, Grouped Bar, Stacked Bar (absolute/percent),
Donut, Pie, Sparkline, Radial Progress; tooltip, legend, crosshair, responsive
layout, touch, accessibility, tests.

**Done criteria:** all 10 charts render in light/dark without console errors or
horizontal overflow at 320–1440 px; keyboard and touch work; component tests
cover empty/one value/all zero/negative/missing/long labels/many series;
SSR + hydration without mismatches; React layer for a single chart ≤ 25 KB gzip.

## Phase 3 — Advanced charts ✅

Heatmap, Radar, Scatter, Funnel, Treemap, Gauge; item tooltips, nearest-point
search, extended interactions.

**Done criteria:** as Phase 2, plus scatter hit testing via k-d tree (≤ 1 ms per
pointer move at 100 k points) and heatmap cells drawn as ≤ 10 paths in SVG.

## Phase 4 — Professional charts ✅

Waterfall, Combo, Calendar Heatmap, Stacked Area; zoom, pan, reset, brush.

**Done criteria:** zoom/pan/brush via mouse, wheel (Ctrl/pinch), touch pinch and
keyboard; controlled `xDomain`; calendar heatmap localised (week start, month names).

## Phase 5 — Performance ✅

Canvas renderer integration and `renderer="auto"` thresholds from benchmarks;
downsampling defaults; benchmark suite (30 → 1 000 000 points; 1/10/20/50 charts;
streaming, resize, filter switching); memory/leak checks; bundle optimisation.

**Done criteria:** reproducible benchmark report committed (`benchmarks/results`);
no leaks after 100 mount/unmount cycles; no long tasks > 50 ms when hovering
charts up to 10 k points (SVG) / 1 M points (canvas, downsampled).

## Phase 6 — Developer experience ✅

Docs site (all pages, live examples, props tables), Playground (code generation,
SVG/Canvas toggle, performance panel), Storybook, export module, npm packaging.

**Done criteria:** docs built only with Jafari Charts; `pnpm pack` contents verified;
`@startupjafari/charts` installable from a tarball in a fresh Vite app and a Next.js app.

## Phase 7 — StudentHub integration 🟡 done on a branch, `0.1.0` is on npm

StudentHub's charts (`shared/ui/chart`, dashboard sparklines, the career funnel) run
on Jafari Charts on the local branch `feat/jafari-charts`, with no changes to
business logic, API contracts or permissions; Recharts is removed. Measured with
StudentHub's own build: chart chunks 124.8 → 51.6 KB gzip, long tasks while hovering
107 ms → 0, hover p95 33.3 → 16.8 ms at 4× CPU slowdown. Report:
`docs/reports/jafari-charts-migration.md` in StudentHub.

Remaining: `0.1.0` is on npm (published 2026-11-27); 1.0.0 is published on 2026-12-04. In
StudentHub, replace the temporary tarball install with the npm release —
`@startupjafari/charts@^1.0.0` once it is published (StudentHub's 7-day
`minimumReleaseAge` allows a release seven days after publishing, or with an exception for
`@startupjafari/*`) — before the branch is merged. Upgrading from 0.1 needs no code
changes.

## Phase 8 — Smooth motion ✅ (1.0.0, steps 1–3 of 5)

Cartesian charts feel continuous under direct manipulation, like Telegram's charts.

1. ✅ Animate parameters instead of shapes: the x and value domains, each series'
   presence and, after a data change, the values themselves (carried over by x or label);
   redirectable motion that keeps its momentum; drag and pinch follow the pointer.
2. ✅ Axis ticks ride the moving scale and fade in and out instead of jumping.
3. ✅ Hidden series fade out while stacks collapse and grouped-bar slots narrow; the axis
   rescales with them.
4. ⏳ Deferred to after 1.0: a canvas render loop that draws animation frames outside
   React.
5. ⏳ Deferred to after 1.0: a minimap (overview strip with a draggable window) under
   time-series charts.

**Done criteria (steps 1–3):** the playground "Motion" scene covers zoom presets and
drag, live data, new data, hiding stacked and grouped series and a category window; a
settled chart schedules no frames; unit tests for motion, tick flow and value carrying;
size budgets raised by the measured cost.

## Phase 9 — Drill-down ✅ (1.0.0)

`DrillDown`: any chart as a level of a hierarchy, to any depth — breadcrumbs, back
button and Backspace, nested or on-demand children, controlled path. The clicked shape
morphs into the marks of the next level (a slice becomes the bars of its breakdown) and
gathers back on the way up, for every chart of the library through the shared scene
model; levels without a chart, still loading or over 400 marks zoom instead.

**Done criteria:** works with all 20 chart types without chart-specific code; keyboard,
focus and live-region announcements follow the level; component tests for the
drill-down and the morph geometry; docs page with examples in en/ru/kk.

## After 1.0

Deferred from 1.0:

- Smooth motion step 4: canvas render loop for animation frames outside React.
- Smooth motion step 5: minimap under time-series charts.
- Load the `DrillDown` morph geometry as a lazy chunk, only if bundle reports show it
  matters.
- Phase 7: switch StudentHub from the tarball to the npm release and merge its branch.
- A GPU-machine benchmark run to revisit the canvas thresholds.

Ideas, not scheduled:

- Framework-free SVG string renderer (`@startupjafari/charts-svg`) for server-side images.
- OffscreenCanvas/worker rendering — only if benchmarks show main-thread benefit.
- Vue/Svelte adapters on top of the core models.
