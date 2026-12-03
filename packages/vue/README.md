# @startupjafari/charts-vue

Vue 3 component for [Jafari Charts](https://www.npmjs.com/package/@startupjafari/charts).

The component mounts the React implementation of the charts (through `createChart` from
`@startupjafari/charts/vanilla`): there is no second renderer, so React and React DOM are
peer dependencies next to Vue.

```bash
npm install @startupjafari/charts-vue @startupjafari/charts react react-dom
```

```vue
<script setup>
import { JafariChart } from '@startupjafari/charts-vue';
const rows = [
  { month: 'Jan', revenue: 120 },
  { month: 'Feb', revenue: 180 },
];
</script>

<template>
  <JafariChart type="bar" :data="rows" x-key="month" y-key="revenue" :height="280" />
</template>
```

`type` is a chart name (`line`, `bar`, `donut`, `calendar-heatmap`…, loaded on demand) or an
imported chart component (`LineChart`, bundled directly). Chart props are attributes
(kebab-case is camel-cased) or one `:props` object; `@click`, `@hover` and the other chart
callbacks are listeners. Replace arrays to update data: in-place mutations are not observed.

MIT © Mehman Jafari
