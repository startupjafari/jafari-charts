# Jafari Charts

**Engineered for performance. Beautiful charts. Zero compromise.**

A self-contained data visualisation library for React with its own math core,
SVG and Canvas renderers and a consistent visual language. No third-party chart
libraries — every scale, curve, layout and interaction is implemented here.

> Status: **1.0, stable.** The packages follow [Semantic Versioning](https://semver.org/):
> a breaking change to the public API — exported components, hooks, functions and types,
> their props and options, the `--jc-*` CSS custom properties and the subpath entry points
> — comes only with a new major version, with a migration note in
> [CHANGELOG.md](CHANGELOG.md). Minor versions add features, patch versions fix bugs.
> Rendering details (exact pixels, animation curves, the generated DOM and internal class
> names) may be refined in any release. Excluded from these guarantees: the
> `@startupjafari/charts-core/internal` subpath (engine internals shared by the packages,
> such as the chart models; it may change in any release) and exports tagged `@internal`.
> Upgrading from 0.1 needs no code changes unless you imported such internals from the
> core (see [CHANGELOG.md](CHANGELOG.md), 1.0.0).
>
> **Experimental:** the building blocks for writing new chart types (`ChartView`,
> `useChartRoot`, `ChartAdapter`, `InteractionState`, `ActiveItem`, `SurfaceHandlers`,
> `SeriesLayer`, `MarkList`, `CanvasMarks`, `TextLabels`, `ChartDataTable`,
> `useStoreSelector` and the `adapter`, `store` and `frame` of `useChart()`) are tagged
> `@experimental` and are outside semver until a 1.x release declares them stable; a minor
> version may change them. The composition API (primitives, `ChartProvider`, `useChart`,
> axes, grid, tooltip, legend, reference and annotation primitives) is stable.

## Install

```bash
pnpm add @startupjafari/charts   # or: npm install @startupjafari/charts
# react and react-dom (>= 18.2, 18 and 19 supported) are peer dependencies
```

## Quick start

```tsx
import { AreaChart, LineChart } from '@startupjafari/charts';

<AreaChart data={users} xKey="date" yKey="count" height={260} />

<LineChart
  data={analytics}
  xKey="date"
  series={[
    { key: 'students', label: 'Студенты' },
    { key: 'teachers', label: 'Преподаватели' },
  ]}
  locale="ru"
  height={280}
/>
```

Charts fill their container's width, follow resizes, pick tick values that never
overlap, show a crosshair and a shared tooltip, a legend for two or more series,
and a hidden data table for screen readers — with no configuration.

Keys are type-checked: `xKey` must be a date/number/string field and series keys
must be numeric fields of your data type.

## Charts

| Family                  | Charts                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cartesian               | `LineChart` · `AreaChart` · `StackedAreaChart` · `BarChart` · `ColumnChart` · `HorizontalBarChart` · `GroupedBarChart` · `StackedBarChart` · `ComboChart` · `WaterfallChart` · `Sparkline` |
| Statistics and finance  | `HistogramChart` · `CandlestickChart` · `ScatterChart` · `BubbleChart`                                                                                                                     |
| Parts of a whole        | `PieChart` · `DonutChart` · `FunnelChart` · `TreemapChart` · `SunburstChart`                                                                                                               |
| Progress and comparison | `RadialProgressChart` · `GaugeChart` · `RadarChart`                                                                                                                                        |
| Time                    | `TimelineChart` · `GanttChart` · `CalendarHeatmap` · `HeatmapChart`                                                                                                                        |
| Flows, graphs and maps  | `SankeyChart` · `TreeChart` · `NetworkChart` · `GeoChart` (your own GeoJSON; no map data ships with the library)                                                                           |

All of them share tooltips, keyboard navigation, an accessible data table, en/ru/kk texts,
themes and server rendering, and work with `DrillDown`, which turns any of them into levels
of a drill-down. See [ROADMAP.md](ROADMAP.md) for project status.

### Drill-down between charts

`DrillDown` turns any charts into levels of a hierarchy: clicking an item opens its
children as the next level, drawn with whatever chart fits it, to any depth.
Breadcrumbs, a back button and Backspace lead back up; children can be nested or loaded
on demand (`loadChildren`), and the path can be controlled (`path` / `onPathChange`).
The clicked shape is cut into pieces that flow into the marks of the next chart and
gather back on the way up — with any pair of charts, none of which knows about drilling.

```tsx
<DrillDown
  data={faculties} // { name, value, children? }
  render={({ items, depth, drill }) =>
    depth === 0 ? (
      <DonutChart data={items} labelKey="name" valueKey="value" {...drill} />
    ) : (
      <BarChart data={items} xKey="name" yKey="value" {...drill} />
    )
  }
/>
```

## Common props

| Prop                                                         | Description                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `height` / `width`                                           | Surface height (default 280). Width follows the container unless fixed.                                                                                                                                                                                                 |
| `theme`                                                      | `'auto'` (default, follows the app), `'light'`, `'dark'` or `createTheme({...})`.                                                                                                                                                                                       |
| `locale`                                                     | `'en'`, `'ru'`, `'kk'` or any BCP 47 tag (Intl number/date formatting).                                                                                                                                                                                                 |
| `animation`                                                  | `false` to disable, or `{ duration, easing, initial }`. Respects reduced motion. Cartesian charts animate the view (axes, stacks, values) on zoom, pan and data changes; other charts morph their shapes.                                                               |
| `renderer`                                                   | `'svg'` (default), `'canvas'`, `'webgl'` (falls back to canvas), `'auto'`, or a custom `RendererModule`.                                                                                                                                                                |
| `tooltip`, `legend`, `crosshair`, `grid`, `xAxis`, `yAxis`   | `false` to hide or an options object (see [Axes](#axes)).                                                                                                                                                                                                               |
| `valueFormatter`, `xFormatter`                               | Custom formatting.                                                                                                                                                                                                                                                      |
| `hiddenSeries` / `onHiddenSeriesChange`                      | Controlled legend toggling.                                                                                                                                                                                                                                             |
| `activeIndex` / `onActiveIndexChange`, `onHover`, `onClick`  | Controlled interaction and events.                                                                                                                                                                                                                                      |
| `zoom`, `brush` / `onBrush`                                  | Ctrl/⌘ + wheel or pinch zooms (a plain wheel scrolls the page), drag pans, `+` `-` `0` and Shift + arrows from the keyboard; drag selects a range. Continuous x axes zoom their domain, bar and category charts a window of whole categories, scatter charts both axes. |
| `xDomain` / `onXDomainChange`, `yDomain` / `onYDomainChange` | Controlled visible domain (continuous x; scatter x and y).                                                                                                                                                                                                              |
| `categoryRange` / `onCategoryRangeChange`                    | Controlled category window `[start, end]` of bar, combo, waterfall and category-axis charts.                                                                                                                                                                            |
| `syncId`                                                     | Charts with the same id share crosshair and tooltip.                                                                                                                                                                                                                    |
| `highlightedSeries`                                          | Controlled emphasis of one series.                                                                                                                                                                                                                                      |
| `loading`, `error`, `onRetry`, `emptyMessage`                | Data states without layout jumps.                                                                                                                                                                                                                                       |
| `title`, `description`                                       | Accessible name and description.                                                                                                                                                                                                                                        |
| `messages`                                                   | Override any built-in string (also funnel, treemap, heatmap and drill-down texts) per chart or in `ChartProvider`.                                                                                                                                                      |

### Axes

`xAxis` always configures the **category / x dimension** and `yAxis` the **value
dimension**, whichever side they are drawn on. In horizontal bar charts the categories
are drawn on the left and the values at the bottom, so `xAxis={false}` hides the
category labels and `yAxis={false}` hides the value axis — hiding one never hides the
other.

| `xAxis` option  | Description                                                                                                                                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hidden`        | Hide the axis (also `xAxis={false}`).                                                                                                                                                                                                                                                                    |
| `tickCount`     | Desired number of ticks (continuous axes).                                                                                                                                                                                                                                                               |
| `format`        | Formats tick labels (numbers, timestamps or category labels).                                                                                                                                                                                                                                            |
| `type`, `utc`   | Override the detected dimension type; interpret times in UTC.                                                                                                                                                                                                                                            |
| `line`, `title` | Axis baseline (default on for bar categories) and title.                                                                                                                                                                                                                                                 |
| `maxLabelWidth` | Category axes: longest a label line may be, px (default 140 at the bottom, 32% of the width on the left).                                                                                                                                                                                                |
| `maxLines`      | Category axes: long labels wrap at word boundaries (and after hyphens) onto up to this many balanced lines — default 2 for text categories, 1 for dates and numbers. The last line ends with `…` if the label still does not fit; `1` truncates. Tooltips and the data table always show the full label. |

Left (horizontal) category axes wrap when a category is tall enough for the lines (font
size × 1.2 per line — `HorizontalBarChart`'s default height leaves room for two); bottom
axes wrap instead of skipping labels when the first word of every label fits its category,
otherwise labels are thinned as before.

| `yAxis` / `y2Axis` option                    | Description                                                                                                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hidden`, `tickCount`, `format`, `title`     | As above.                                                                                                                                                                  |
| `min`, `max`, `includeZero`, `scale`, `nice` | Domain: fixed bounds, zero (`true`, `false`, `'auto'`), `'linear'` or `'log'`, round bounds.                                                                               |
| `line`                                       | Axis baseline (default off).                                                                                                                                               |
| `integer`                                    | Whole-number ticks only, for counts (users, complaints): 0–2 gets 0, 1, 2 instead of 0, 0.5, 1 …; the domain is rounded out to whole numbers. Also on `ScatterChart` axes. |

### Series

`series` entries take `key`, `label`, `color`, `type`, `curve`, `dashed`, `axis`,
`stackId`, `dots`, `symbol`, `format` and, for bar series,
`colorBy: (datum, index) => string | undefined` — a colour per bar (`index` is the index in
`data`, also for time data that the chart sorts; `undefined` keeps the series colour).
Tooltips show each bar's colour; the legend keeps the series colour. `WaterfallChart`
colours its own bars.

```tsx
<HorizontalBarChart
  data={universities}
  xKey="name"
  series={[
    { key: 'complaints', colorBy: (d) => (d.id === myId ? 'var(--jc-series-2)' : undefined) },
  ]}
  yAxis={{ integer: true }}
  xAxis={{ maxLabelWidth: 160 }}
/>
```

Chart-specific interaction props:

| Prop                                                     | Description                                                                                        |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `ScatterChart` `onBrush({ x, y, indices })`              | Rectangle selection: data ranges and the indices of the points inside.                             |
| `CalendarHeatmap` `activeDate` / `onActiveDateChange`    | Controlled highlighted day (`Date`, timestamp or ISO string; `null` = none).                       |
| `CalendarHeatmap` `brush` / `onBrush({ from, to })`      | Drag across days, or Shift + arrows, to select a date range (highlighted until Escape or a click). |
| `TreemapChart` `drilldownPath` / `onDrilldownPathChange` | Controlled drill-down: names from the top-level category (`[]` = whole tree).                      |

Pie, donut, gauge, radial progress and radar charts intentionally have no zoom.

Composable primitives (`ChartReferenceLine`, `ChartReferenceArea`,
`ChartReferenceDot`, `ChartAnnotation`, …) can be placed inside any cartesian chart:

```tsx
<LineChart data={data} xKey="date" yKey="value">
  <ChartReferenceLine y={100} label="Target" />
</LineChart>
```

Reference primitives take data values. `ChartLabel`, `ChartMarker` and
`ChartAnnotation` take pixels — convert with `useChartCoordinates()` inside a chart:

```tsx
function Peak() {
  const { x, y } = useChartCoordinates();
  return (
    <ChartAnnotation x={x('2025-03-01')} y={y(812)}>
      Record
    </ChartAnnotation>
  );
}
```

Primitives rendered outside a chart need the theme scope: wrap them in an element
with `className="jc-root"` and render `<ChartStyles />` once.

## Theming

All visual parameters are CSS custom properties (`--jc-*`):

```css
.jc-root {
  --jc-series-1: #0ea5e9;
  --jc-radius: 6px;
}
```

or in JS:

```tsx
import { ChartProvider, createTheme } from '@startupjafari/charts';

const brand = createTheme({ series: ['#0EA5E9', '#22C55E'], dark: { grid: '#1f2937' } });

<ChartProvider theme={brand} locale="ru">
  …
</ChartProvider>;
```

Styles are injected automatically. For a strict CSP, import
`@startupjafari/charts/styles.css` and set `<ChartProvider injectStyles={false}>`.

## Export

The export module is a separate entry and is never part of your main bundle unless imported:

```ts
const { exportChart } = await import('@startupjafari/charts/export');
await exportChart(element, { format: 'png', scale: 2, background: 'light', filename: 'growth' });
await exportChart(element, { format: 'pdf', pdf: { title: 'Growth', page: 'a4' } });
```

Formats: `svg`, `png`, `webp`, `pdf` (vector, no dependencies), `csv` and `json` (rows and
series metadata).

## Plugins (experimental)

`plugins` on a chart or on `ChartProvider` add layers under or over the data and observe
hover, click and zoom:

```tsx
import { thresholdBandPlugin, watermarkPlugin } from '@startupjafari/charts';

<LineChart
  data={rows}
  xKey="date"
  yKey="value"
  plugins={[thresholdBandPlugin({ bands: [{ from: 80 }] }), watermarkPlugin({ text: 'Draft' })]}
/>;
```

## Vue, Svelte and vanilla JS

`createChart` (`@startupjafari/charts/vanilla`), `@startupjafari/charts-vue` and
`@startupjafari/charts-svelte` mount the React implementation into any element, so React
and React DOM are installed as peer dependencies:

```ts
import { createChart } from '@startupjafari/charts/vanilla';

const chart = createChart(el, 'line', { data: rows, xKey: 'month', yKey: 'revenue' });
chart.update({ data: next });
chart.destroy();
```

## Accessibility

- Focusable chart surface with name and description; arrow keys move between data
  points, values are announced in a polite live region; Enter triggers `onClick`.
- Zoom and selection have keyboard equivalents (`+` `-` `0`, Shift + arrows to pan or to
  extend a calendar selection); the visible or selected range is announced, and the reset
  control is a real button outside the chart image.
- Visually hidden data table (automatic up to 60 rows, configurable).
- Legend items are buttons with `aria-pressed`.
- `differentiate` adds marker shapes and dash patterns so series never rely on colour alone.
- Reduced motion and forced-colours modes are respected.

## Next.js

Charts work in the App Router, including imports from Server Components (component
modules carry `"use client"`; pages prerender with the chart SVG). Add the package
to `optimizePackageImports` so only the chart families you import are shipped —
Next.js does the same for other barrel packages such as Recharts:

```js
// next.config.mjs
export default { experimental: { optimizePackageImports: ['@startupjafari/charts'] } };
```

Measured with Next.js 15 (`LineChart` + `DonutChart` imported in a Server
Component): 41 KB of route JS with the option, 74 KB without it. Each chart
family is also available as a subpath (`@startupjafari/charts-react/cartesian`, `/pie`,
`/radial`, `/scatter`, `/radar`, `/heatmap`, `/funnel`, `/treemap`, `/timeline`,
`/sunburst`, `/sankey`, `/tree`, `/network`, `/geo`, `/drilldown`, `/plugins`,
`/primitives`).

## Server rendering

With React 19, the stylesheet is emitted during server rendering (hoisted
`<style precedence>`). React 18 has no style hoisting, so styles are injected on
the client — server-rendered React 18 apps should import
`@startupjafari/charts/styles.css` to avoid unstyled HTML before hydration.

Charts render on the server at `initialWidth` (default 640 px) and hydrate
without mismatches, then adapt to the real width. React components ship with the
`"use client"` directive for the Next.js App Router.

## Bundle size

Measured with `pnpm size` (consumer build, minified + gzip, React external):

| Import                                                   | gzip     |
| -------------------------------------------------------- | -------- |
| Base core (scales, geometry, curves, data, formatting)   | 12.3 KB  |
| React layer for `LineChart` (core external)              | 20.0 KB  |
| `LineChart` total (React layer + all math it uses + CSS) | 46.0 KB  |
| `DrillDown` (core external)                              | 8.0 KB   |
| Everything from `@startupjafari/charts` (all charts)     | 114.3 KB |
| `createChart` (vanilla; chart families load lazily)      | 1.6 KB   |
| Canvas renderer (lazy chunk)                             | 1.8 KB   |
| WebGL renderer (lazy chunk)                              | 7.4 KB   |
| Export module with PDF and JSON (separate entry)         | 11.5 KB  |

Apps pay only for the charts they import: the five hierarchy, flow, graph and map charts
together add 48.3 KB to an app that uses only them; one `LineChart` stays at 46.0 KB.

## Performance

Reproducible with `pnpm bench`, `pnpm bench:core` and `pnpm bench:leak`
(production build, Chromium; full tables in
[benchmarks/results/REPORT.md](benchmarks/results/REPORT.md)). Absolute numbers
depend on the machine; these come from an Intel i5-12400 without GPU acceleration:

- Hover costs one frame (16.6 ms p50) for every chart and size measured, including
  line charts with 1 000 000 points and scatter plots with 100 000 points.
- Pointer hit testing: 0.4 µs (line, 1 M points), 1.3 µs (scatter, 100 k points).
- Line chart with 1 000 000 points: first render 117 ms, data update 140 ms (LTTB
  downsampling to ~2 points per pixel); DOM size stays ~75 nodes at any data size.
- 50 charts on one page: mount 147 ms, filter switch 46 ms, resize 43 ms.
- No leak: 0.17 MB heap growth over 3 500 chart mounts after warm-up, 0 DOM nodes left.

### Against Chart.js, ECharts and uPlot

`pnpm bench:compare` runs the same scenarios through each library's public API in the
same container and writes [benchmarks/results/COMPARE.md](benchmarks/results/COMPARE.md),
including a generated list of where Jafari Charts loses. The current file is one run in
the normal condition only (software rendering, no GPU), so treat it as indicative:

- Line and area charts up to 1 M points pan at 60 FPS in every library; Jafari uses the
  least main-thread time while panning (10 k points and more), and its 1 M-point first render (30 ms) trails
  Chart.js (18 ms).
- Bars: Jafari leads at 10 k (56 vs 33 FPS panning, Chart.js next) and in first render
  up to 1 M bars.
- Scatter plots with 100 k points and dashboards of 24 charts trail uPlot (28 vs 49 FPS;
  up to ×5 on 24 bar or scatter charts with 10 k points each), and Jafari keeps more
  memory (it retains rows and columns; uPlot draws from plain arrays).
- Size of a one-line-chart app (gzip): uPlot 21.6 KB, Jafari 46.1 KB (React external),
  Chart.js 52.2 KB, ECharts 161 KB.

`pnpm bench:targets` checks the project's own goals: 22 of 24 pass; panning 10 k bars
(51.7 FPS) and 100 k scatter points (28 FPS) miss their 55 and 50 FPS targets.

## Packages

| Package                        | Purpose                                            |
| ------------------------------ | -------------------------------------------------- |
| `@startupjafari/charts`        | Main package (React components + utilities)        |
| `@startupjafari/charts-core`   | Framework-independent math core, zero dependencies |
| `@startupjafari/charts-react`  | React adapter                                      |
| `@startupjafari/charts-canvas` | Canvas 2D renderer, renderer contract              |
| `@startupjafari/charts-webgl`  | WebGL2 renderer (loaded lazily)                    |
| `@startupjafari/charts-themes` | Tokens, themes, CSS                                |
| `@startupjafari/charts-export` | SVG/PNG/WebP/PDF/CSV/JSON export                   |
| `@startupjafari/charts-vue`    | Vue 3 component (mounts the React charts)          |
| `@startupjafari/charts-svelte` | Svelte action (mounts the React charts)            |

## Development

The repository has one entry point for running it: `deploy.sh`.

```bash
./deploy.sh doctor      # Node 24 (via nvm), pnpm, free ports
./deploy.sh up          # docs site + playground on http://localhost:5180 (background)
./deploy.sh up storybook
./deploy.sh status      # what runs and where; ./deploy.sh logs, ./deploy.sh down
./deploy.sh test        # the CI quality checks
```

`./deploy.sh help` lists every command. See [DEVELOPMENT.md](DEVELOPMENT.md) and
[ARCHITECTURE.md](ARCHITECTURE.md).

## License

MIT © Mehman Jafari. See [LICENSE](LICENSE).
