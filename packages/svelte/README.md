# @startupjafari/charts-svelte

Svelte action for [Jafari Charts](https://www.npmjs.com/package/@startupjafari/charts).

The action mounts the React implementation of the charts (through `createChart` from
`@startupjafari/charts/vanilla`): there is no second renderer, so React and React DOM are
peer dependencies. An action is a plain function, so no compiler integration is needed and
Svelte 3, 4 and 5 work.

```bash
npm install @startupjafari/charts-svelte @startupjafari/charts react react-dom
```

```svelte
<script>
  import { chart } from '@startupjafari/charts-svelte';
  let rows = [
    { month: 'Jan', revenue: 120 },
    { month: 'Feb', revenue: 180 },
  ];
</script>

<div use:chart={{ type: 'bar', data: rows, xKey: 'month', yKey: 'revenue', height: 280 }} />
```

`type` is a chart name (`line`, `bar`, `donut`…, loaded on demand) or an imported chart
component. New parameters update the chart; a new `type` mounts a new one. `onReady` receives
the chart handle.

MIT © Mehman Jafari
