# Jafari Charts 1.0: public API review

Review of everything the six packages export, done before 1.0 freezes the API under
semver. Base: `release/v1.0.0` at `aeae808`. Date: 2026-12-03.

**What was looked at:** every entry (`packages/*/src/index.ts`,
`packages/react/src/entries/*.ts`) and every `exports` subpath. The TypeScript checker
listed each export, its TSDoc, and the types its public declarations reach. Chart props
were compared side by side. Defaults were checked against the code.

**This branch changes nothing that breaks.** It adds TSDoc, aliases and `@internal`
tags (the [section at the end](#what-this-branch-changed) lists them). Every removal,
rename or narrowing below is a **proposal** for the lead to decide.

## Surface at a glance

| Entry                                            | Exports | Notes                                                                          |
| ------------------------------------------------ | ------: | ------------------------------------------------------------------------------ |
| `@startupjafari/charts` (main)                   |     163 | React entry plus 10 theme and 11 core re-exports                               |
| `@startupjafari/charts/core` = `charts-core`     |     305 | `export *` of 47 modules; **130 now tagged `@internal`**                       |
| `@startupjafari/charts/themes` = `charts-themes` |      22 | 3 tagged `@internal`                                                           |
| `@startupjafari/charts/export` = `charts-export` |      16 |                                                                                |
| `@startupjafari/charts-react` (+ 10 subpaths)    |     142 | 20 charts, `DrillDown`, primitives and the building blocks for new chart types |
| `@startupjafari/charts-canvas`                   |       6 | Loaded lazily by the React layer                                               |
| `styles.css` (`charts`, `charts-themes`)         |       — |                                                                                |

Some of this has never been published. `DrillDown`, the `/drilldown` subpath, core
`motion`/`tick-flow`/`morph`, `ChartViewProps.morphKey` and the new `ChartMessages` keys
`drilldown`/`drillLevel` all came after `v0.1.0`. **Changing them before 1.0 affects no
npm user.**

## Proposed semver contract (needed whatever is decided below)

1. **Public** means an untagged export of a documented entry. Removing or renaming it,
   or narrowing what it accepts, needs a major version.
2. **`@internal` exports are outside semver.** They exist only so the sibling packages
   can share code. The README and the core package README should say this in one
   sentence, e.g. in a "Stability" section.
3. **Types the library gives you may grow in a minor.** New members on these types do
   not need a major: `ChartMessages`, `ThemeTokens`, event payloads, `ChartInstance`,
   `SeriesInfo`, `TooltipData`. If you write your own `ChartMessages` or `ThemeTokens`,
   type it as `Partial<…>`, as the `messages` prop already does. `drilldown` and
   `drillLevel` were added to `ChartMessages` in this cycle, so this will happen again.
4. Default values and visual output are **not** API. Changing them is a minor change
   with a CHANGELOG note.

## Breaking-change proposals, ranked

Each item gives: **what** would change, **why**, the **migration** for users, and a
**recommendation**:

- **do now**: change it in 1.0;
- **keep**: freeze it as it is;
- **defer**: leave it for 2.0, or do it in 1.x if it can be made additive.

### 1. Core: decide what `@startupjafari/charts-core` promises (done)

- **What.** `packages/core/src/index.ts` is `export *` of 47 modules: 305 names, and
  the umbrella `/core` re-exports all of them. Of these, 130 are engine glue, now tagged
  `@internal`:
  - the chart models (`build*Model`, `*Spec`, `*Model`);
  - the layout helpers (`computeCartesianFrame`, `continuousTicks`, `pieLayout`…);
  - motion and tick flow (`createMotion`, `createTickFlow`, `carryValues`);
  - scene transitions and interaction glue (`zoomDomain`, `frameThrottle`…);
  - the Kazakh ICU fallback.
- **Why.** These change with every rendering feature. In the last week alone,
  `CartesianSpec.view`, `AxisSpec.tickDomain`, `CartesianSeriesSpec.presence`,
  `AxisTick.opacity`, `FrameOptions.labelWidths` and `CartesianFrame.labelWidths` were
  added, and `buildCartesianModel` changed. With `export *` every one of them is frozen
  at 1.0.
- **Options.**
  - **A (preferred).** Replace `export *` with an explicit list of the public modules:
    scales, ticks, geometry, curves and easing, tween, formatting, data utilities,
    algorithms, color, `scene/marks`, `scene/draw`, `interaction/store`, and the types
    the React API uses: `CartesianFrame`, `AnyScale`, `AxisTick`, `GaugeBand`,
    `FunnelVariant`, `FunnelPercentBase`, `Formatter`.
    Move the `@internal` modules to a subpath that the umbrella does not re-export,
    `@startupjafari/charts-core/internal`, and have `charts-react` and `charts-canvas`
    import from it. Mechanical work: 62 imported names in 20 files of `packages/react`
    and `packages/canvas` (counted with the checker), plus
    `exports`/`publishConfig.exports` in `packages/core/package.json` and a `pack:check`
    entry.
  - **B (minimum, already in place).** Keep the exports and let the `@internal` tag be
    the boundary, stated in the README.
- **Migration (A).** A user who imported a chart model, such as `buildPieModel`, from
  `@startupjafari/charts/core` imports it from `@startupjafari/charts-core/internal`
  instead, with no stability promise. Nothing documented on the site is affected: the
  docs show only `createLinearScale` from `/core`.
- **Recommendation: do now (A),** or ship B and do A before anyone depends on the models.
- **Needed either way.** CHANGELOG `[Unreleased] → Added → Core` lists
  `createMotion`/`createDomainMotion`, `createTickFlow`, `carryValues`/`carryCategories`,
  `cartesianDomains`, `CartesianSpec.view`, `AxisSpec.tickDomain`,
  `CartesianSeriesSpec.presence`, `FrameOptions.labelWidths` and
  `CartesianFrame.labelWidths` as public additions. If the tags stand, that entry should
  say they are internal engine APIs. I did not edit `CHANGELOG.md` (the lead does).
- **Done (option A).** `packages/core/src/index.ts` lists the public API explicitly: 174
  names (scales and ticks, geometry, curves, easing, tween, formatting with messages,
  data utilities, algorithms, colour, `scene/marks`, `drawMark`/`markPath`/`isStrokeMark`,
  the store, and the types the React API uses: `AxisTick`, `AnyScale`, `CartesianFrame`,
  `GaugeBand`, `FunnelVariant`, `FunnelPercentBase`, `Formatter`, `Mark`…). The 130
  `@internal` names are exported from `packages/core/src/internal.ts`, the new subpath
  `@startupjafari/charts-core/internal` (`exports`, `publishConfig.exports`, a separate
  Vite entry, type-checked and smoke-tested by `pack:check`, which also asserts that
  neither `charts-core` nor `@startupjafari/charts/core` exports `buildPieModel`).
  `charts-react` and `charts-canvas` (and `benchmarks/core.mjs`) import the internal
  names from the subpath. The checker walk from every public entry of all six packages
  (exports, then their declared and inferred types) reaches no `@internal` declaration,
  so nothing had to be made public. CHANGELOG 1.0.0 lists the move under "Changed" →
  "Packages" with the migration, and the motion APIs as internal; the README,
  the core package README and the docs (API reference, "Upgrading from 0.1", en/ru/kk)
  say `/internal` is outside semver.

### 2. React building blocks: exclude them from semver for now (done)

- **What.** The primitives entry exports the toolkit for writing new chart types:
  - `ChartView` and `ChartViewProps`;
  - `useChartRoot`, `ChartRoot` and `ResolvedAnimation` (reachable, not exported);
  - `ChartAdapter`, `InteractionState`, `ActiveItem`, `SurfaceHandlers`;
  - `SeriesLayer`, `MarkList`, `CanvasMarks`, `TextLabels`, `ChartDataTable`/`DataTable`;
  - `useStoreSelector`;
  - and through `useChart()`, `ChartInstance.adapter`, `.store` and `.frame`.

  The API reference documents them as "Building blocks for new chart types".

- **Why.** They describe internals, not a designed extension API, and they keep
  changing:
  - `ChartViewProps` has 31 members, among them `morphKey` (added this cycle),
    `surfaceHandlers`, `legendForSingle`, `controls`, `canvasThreshold` and
    `dimOnActive`;
  - `ChartAdapter` gains members whenever an interaction is added (`syncKey`,
    `fromSyncKey`);
  - DrillDown's scene publishing went into `ChartView` this week.

  Freezing them blocks most future React work, or forces 2.0 for small refactors.
  `ChartAdapter` is implemented by users, so even adding a required method breaks them.

- **Options.**
  - Add `@experimental` to the TSDoc of these exports and say in the API reference
    ("Building blocks") and the README that they are excluded from semver until a 1.x
    release declares them stable.
  - Or go further: move them to `@startupjafari/charts-react/unstable` (re-exported from
    the old names with `@deprecated` until 2.0).
- **Stays stable.** The composition API: `ChartProvider`/`useChartConfig`, `useChart`
  and `useOptionalChart` (for `id`, `width`, `height`, `plot`, `locale`, `messages`,
  `series`, `toggleSeries`), `useChartCoordinates`, `useReducedMotion`, the reference
  and annotation primitives, `ChartAxis`/`XAxis`/`YAxis`, `ChartGrid`,
  `ChartCrosshair`/`ChartCursor`, `ChartTooltip`, `ChartLegend`, `SeriesKey`,
  `ChartStyles` and the state overlays.
- **Migration.** None for the tag. With the subpath move, change the import path.
- **Recommendation: do now** (the `@experimental` tag plus the doc sentence). The tag is
  not breaking; deciding it later is.
- **Done.** `@experimental` on every export listed above and on `ChartInstance.adapter`,
  `.store` and `.frame`; the README status note and the API reference "Building blocks"
  lead (en/ru/kk) say they are outside semver until a 1.x release declares them stable.
  No subpath move.

### 3. `texts` duplicates `messages` on FunnelChart, TreemapChart and DrillDown (done)

- **What.** Three props of the same kind:
  - `FunnelChart` `texts?: Partial<FunnelTexts>`;
  - `TreemapChart` `texts?: Partial<TreemapTexts>`;
  - `DrillDown` `texts?: Partial<DrillDownTexts>`.

  Each `*Texts` type is a `Pick<ChartMessages, …>`, and the charts already merge
  `messages` over the same keys.

- **Why.** Two props set the same strings, and it is not obvious which one wins (`texts`
  does). The pattern also invites a fourth `texts` on the next chart. `messages` works
  per chart and in `ChartProvider`. `texts` works only per chart.
- **Migration.** `texts={{ stage: 'Шаг' }}` becomes `messages={{ stage: 'Шаг' }}`. The
  keys are identical.
- **Recommendation: do now.** On `DrillDown` (unreleased) remove it outright. On Funnel
  and Treemap (in 0.1.0) either remove it in 1.0, or keep it with `@deprecated` and
  remove it in 2.0. The `FunnelTexts`, `TreemapTexts` and `DrillDownTexts` types go with
  it.
- **Done.** `DrillDown` `texts` and `DrillDownTexts` are removed (strings from
  `messages`). Funnel and Treemap `texts`, `FunnelTexts` and `TreemapTexts` are
  `@deprecated` (still working, `texts` still wins), to be removed in 2.0.

### 4. `lightTheme` / `darkTheme` are tokens, not themes (done)

- **What.** `lightTheme` and `darkTheme` (themes, and the umbrella main entry) are
  `ThemeTokens`, while `theme=` takes a `ThemeInput` (`'light' | 'dark' | 'auto' | Theme`).
- **Why.** `<LineChart theme={lightTheme} />` reads naturally and does not type-check.
  The name says "theme" and the value is a token table. They are also mutable globals:
  `lightTheme.grid = …` silently changes every chart rendered after it.
- **Migration.** Add `lightTokens`/`darkTokens` typed `Readonly<ThemeTokens>`. Keep
  `lightTheme`/`darkTheme` as `@deprecated` aliases until 2.0. Nothing breaks.
- **Recommendation: do now** (additive). Make the new names `Readonly` from the start.
- **Done.** `lightTokens`/`darkTokens: Readonly<ThemeTokens>` in themes and the umbrella;
  `lightTheme`/`darkTheme` are `@deprecated` aliases of the same objects. Internal uses,
  the docs and the size scenario use the new names.

### 5. TreemapChart: `onDrilldown` and `onDrilldownPathChange` overlap (done)

- **What.** Both fire on every drill. `onDrilldownPathChange(path)` gives the ids used
  by `drilldownPath` (`name#1` for duplicate siblings). `onDrilldown(path)` gives display
  names.
- **Why.** It is the only chart with two callbacks for one event. `DrillDown` uses
  `path` / `onPathChange`, the same controlled pattern as `onDrilldownPathChange`.
- **Migration.** Use `onDrilldownPathChange`. For display names, use
  `onClick(event).path` (already names).
- **Recommendation: do now.** Mark `onDrilldown` `@deprecated` in 1.0 and remove it in
  2.0, or remove it in 1.0 if 0.1.0 adoption is negligible.
- **Done.** `onDrilldown` is `@deprecated` (still fires). The docs props table lists
  `drilldownPath` / `onDrilldownPathChange` and the drill-down example uses the latter.

### 6. Pie: `labels={false}` does not hide the labels (behaviour bug, fix before 1.0)

- **What.** In `PolarPie` (`packages/react/src/charts/polar/PieChart.tsx`),
  `props.labels === false || props.labels === undefined` maps to
  `donut ? 'none' : 'inside'`, so a **PieChart with `labels={false}` still draws inside
  labels**. The docs promise `false` hides them, and the "Classic pie" example and the
  pie thumbnail pass `labels={false}` expecting no labels.
- **Fix.** Map `false` to `'none'`, and map `undefined` to `donut ? 'none' : 'inside'`.
- **Why it is not fixed here.** Fixing it changes the docs' visual baselines (pie
  "Classic" example, pie thumbnails), which another agent is running. It needs a
  baseline update in the same change.
- **Recommendation: do now**, together with `pnpm test:visual:docs:update`.

### 7. Mutable exported constants (done)

- **What.** These are typed as mutable objects:
  - `DURATION: Record<TimeUnit, number>` (core);
  - `lightTheme`/`darkTheme: ThemeTokens` (themes, see 4).

  `palette`, `lightSeries`, `darkSeries`, `MESSAGES`, `CURVES`, `SYMBOL_SHAPES` and
  `EASINGS` are already `as const` or `Readonly`.

- **Why.** A write to any of them changes library behaviour globally.
  `Readonly<…>` costs nothing for readers: TS lets readonly values go where mutable
  ones are expected.
- **Migration.** Only code that assigns into library constants breaks.
- **Recommendation: do now.**
- **Done.** `DURATION` is `Readonly<Record<TimeUnit, number>>`; `lightTheme`/`darkTheme`
  (and `lightTokens`/`darkTokens`) are `Readonly<ThemeTokens>`. Type level only, no
  `Object.freeze`.

### 8. Unused exported type `Orientation` (done)

- **What.** `Orientation = 'vertical' | 'horizontal'` (core `types`) is not used by any
  declaration. Bar charts spell the union inline for `layout`, and funnels for
  `orientation`.
- **Recommendation: do now.** Remove it, or use it for `BarChartProps.layout` and
  `FunnelChartProps.orientation`; the second is non-breaking. (`Locale` had the same
  problem; this branch now uses it for every `locale` prop.)
- **Done: removed.** The simpler option: using it would add core type imports to the
  bar and funnel prop files for no gain in the emitted types (the inline union reads the
  same in editors). The CHANGELOG gives the one-line migration.

### 9. Waterfall `colors` has a different shape from every other `colors` (keep)

- **What.** `WaterfallChartProps.colors` is `{ increase?, decrease?, total? }`. Pie,
  Scatter, Treemap, Funnel, Heatmap and Calendar use `colors: readonly string[]`.
- **Why it is acceptable.** The types reject the wrong shape, and the meaning (colours
  by role) is clear on the chart.
- **Alternative.** Rename it to `stepColors`, keeping `colors` deprecated.
- **Recommendation: keep.**

### 10. Event payload naming differs between charts (keep; additive fixes in 1.x)

- **What.** Payloads share `datum`, `index` and `value`, and differ in the rest:

  | Chart     | Name field         | Other fields                                      |
  | --------- | ------------------ | ------------------------------------------------- |
  | Cartesian | (none; `x` is raw) | `series`, `x`                                     |
  | Pie       | `label`            | `share`                                           |
  | Funnel    | `label`            | `ofFirst`, `ofPrevious`, `dropOff`, `dropOffRate` |
  | Radar     | `label`            | `series`                                          |
  | Scatter   | (none)             | `series`, `x`, `y`, `size`                        |
  | Heatmap   | `xLabel`, `yLabel` | `x`, `y`, `xIndex`, `yIndex`                      |
  | Calendar  | (none)             | `date`                                            |
  | Treemap   | **`name`**         | `key`, `path`, `share`, `depth`, `leaf`           |

- **Why it is acceptable.** Each payload fits its chart, and `DrillDown` relies only on
  `datum`, which all of them have. The one real naming outlier is Treemap's `name`.
- **Migration.** None. Add `label` to `TreemapItemEvent` (alias of `name`) and `label`
  (the formatted category) to `ChartItemEvent` in 1.x; both are additive.
- **Recommendation: keep.** Additive aliases can come in 1.x.

### 11. Same concept, different prop names (keep; aliases in 1.x if wanted)

| Concept                | Names in use                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bar/funnel direction   | `layout` (bar charts) / `orientation` (funnel)                                                                                                   |
| Mark corner rounding   | `barRadius` (bar charts) / `cornerRadius` (pie, heatmap, treemap)                                                                                |
| Centre text            | `centerValue` + `centerLabel` (donut, radial progress) / `label` (gauge)                                                                         |
| Value-axis tick format | `yAxis.format` (cartesian, scatter) / `tickFormatter` (radar)                                                                                    |
| Stacking               | `BarChart stacked: boolean \| 'absolute' \| 'percent'` / `StackedBarChart mode`                                                                  |
| Legend option type     | `boolean \| LegendOptions` everywhere, but `RadialProgressChart legend: boolean`                                                                 |
| Numeric range tuples   | `readonly [number, number]` (`xDomain`, `yDomain`, `categoryRange`, heatmap `domain`) / mutable `[number, number]` (`ScatterBrushEvent.x`, `.y`) |

None of these is wrong on its own chart. All can be aligned later with additive aliases
(for example `cornerRadius` on bars, `centerLabel` on the gauge, `LegendOptions` on
radial progress). **Recommendation: keep.**

### 12. `ExportChartOptions` is not a discriminated union (defer to 2.0)

- **What.** `{ format: ExportFormat; data?: T[]; csv?: CsvOptions<T>; … }`. CSV needs
  `data` and only fails at runtime ("CSV export needs `data`").
- **Why defer.** A union keyed by `format` breaks callers that build options with a
  variable `format: ExportFormat`.
- **Recommendation: defer.** The TSDoc now says `data` is required for CSV.

### 13. `CsvColumn.format` receives `T[keyof T]` (defer to 2.0)

- **What.** The value parameter is the union of all field types, not the type of the
  column's field.
- **Why defer.** A per-key mapped union breaks generic callers (`{ key: k }` with
  `k: keyof T & string` no longer type-checks).
- **Recommendation: defer.**

### 14. Formatting helpers mix positional and options signatures (keep)

- **What.** `formatNumber(v, { locale, … })` and `formatDate(v, { locale, … })` take an
  options object. `formatCompact(v, locale, digits)`, `formatPercent(v, locale, digits)`
  and `formatCurrency(v, currency, locale, options)` take positional arguments.
- **Why it is acceptable.** All are documented and used in the docs. Options-object
  overloads can be added in 1.x without breaking anything.
- **Recommendation: keep.**

### 15. Smaller items (keep unless noted)

- `CartesianFrame.x`/`y` are the **drawn** axes: in horizontal bar charts `y` is the
  category scale. The `xAxis`/`yAxis` props are logical (categories / values). This is
  now documented on `CartesianFrame`. Keep.
- `BarChart` exposes `layout` and `stacked`, which overlap `HorizontalBarChart`,
  `StackedBarChart` and `GroupedBarChart`. They are convenient and harmless. Keep.
- `ChartAxis`, `ChartGrid`, `SeriesLayer`, `TextLabels` and `ChartDataTable` are
  `memo()` components (`MemoExoticComponent`), while the other components are plain
  functions. Switching later is a type-level change. Keep them as they are.
- `access()` (core) returns `V | unknown`, which is `unknown`. Narrowing it would be
  wrong for key accessors. Keep, or make it `@internal` with the data helpers if 1A
  goes ahead.
- `ScatterChartAxisOptions` redeclares `line`, which it already inherits from
  `YAxisOptions`. Harmless. Keep.
- Packages are ESM-only (no `require` condition). Node ≥ 22.12 can `require()` ESM.
  Keep, and state it in the README "Install" section.

## Additive follow-ups (no breaking change, any 1.x)

- **Forgotten exports.** These types are reachable from public declarations but cannot
  be imported by name: `ResolvedAnimation` (`ChartRoot.animation`), `DateInput`
  (calendar props), `ChartStateProps`, `CanvasMarksProps`, `SeriesLayerProps`,
  `TreemapCommonProps`, the reference primitives' value type (`number | string | Date`)
  and core `MarkBase`.
- **Umbrella type re-exports.** `@startupjafari/charts` does not re-export types its own
  props use: `NumericKey`, `DimensionKey`, `KeysMatching`, `GaugeBand`, `FunnelVariant`,
  `FunnelPercentBase`, `EasingName`, `EasingFunction`, `DownsampleMethod`, `Locale`,
  `Mark`, `TextMark`, `CartesianFrame`, `AxisTick`, `Store`. Users import them from
  `/core`.
- **Missing interaction props** where other charts have them:
  - `GaugeChart`: `tooltip`, `onHover`, `onClick`;
  - `RadialProgressChart`: `onHover`, `onClick`, `activeIndex`;
  - `TreemapChart`: `activeIndex`.

## What this branch changed

All of it is non-breaking. Commits are on the worktree branch, fast-forwarded onto
`release/v1.0.0`.

1. **TSDoc on every public export and member.** Every export of all six entries has
   TSDoc, and so does every member of the React prop, option, event and building-block
   types. Before, 280 React members and about 100 core, themes, canvas and export
   exports had none. Defaults were checked against the implementation.

   Wrong docs were corrected:
   - `ChartGrid.zeroLine` is a pixel y, not a flag;
   - `RasterExportOptions.quality` is WebP only (JPEG is not supported);
   - `GaugeChart.color` is overridden by band colours;
   - scatter grids draw vertical lines by default.

2. **Named prop types.** The API reference already promises `<Chart>Props` for every
   chart; four were missing. Added `LineChartProps`, `HorizontalBarChartProps`,
   `GroupedBarChartProps`, `ComboChartProps` (aliases identical to what the components
   accepted), `CartesianBrushEvent` (the cartesian `onBrush` payload, matching the named
   scatter and calendar brush events) and `SeriesKeyProps` (named in the API reference,
   not exported).
3. **`@internal` tags** on 130 core and 3 themes exports. Tagging is documentation only:
   no `stripInternal`, nothing removed. The TypeScript checker confirmed that no
   untagged public declaration, starting from any package entry, reaches an `@internal`
   one. Tagged:
   - core `charts/*` models, except `GaugeBand`, `FunnelVariant`, `FunnelPercentBase`;
   - `layout/axis`, `layout/cartesian`, `layout/polar`, except `AxisTick`, `AnyScale`,
     `CartesianFrame`;
   - `interpolation/motion`, `layout/tick-flow`, `data/morph`, `scene/transition`,
     `interaction/scheduler`, `interaction/zoom`;
   - `scene/draw` batching: `batchMarks`, `MarkBatch`, `styleKey`, `pickStyle`;
   - `formatting/locale-data`, except `Formatter`;
   - themes: `normalizeTheme`, `themeInlineVars`, `themeScopedCss`.
4. **`locale` props typed as core `Locale`.** `BaseChartProps.locale`,
   `ChartConfig.locale` and `DrillDownProps.locale` are now
   `'en' | 'ru' | 'kk' | (string & {})`. Any string is still accepted, and editors
   suggest the built-in locales. Checked: assignment from `string`, interface extension
   with `locale?: string`, and reading the prop as a string.
5. **`DrillDown` key props.** `labelKey`/`idKey` are now
   `KeysMatching<T, string | number>` and `childrenKey` is
   `KeysMatching<T, readonly unknown[]>`, as on the charts. `DrillDown` is unreleased.
6. **README.** The list of chart-family subpaths now includes `/drilldown`.
