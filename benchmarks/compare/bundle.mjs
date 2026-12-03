// Bundle size of a minimal app per library: one line chart, production build (minified,
// tree-shaken), measured as the initial chunk; lazy chunks are listed separately.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const here = resolve(import.meta.dirname);
const tmp = join(here, '.size-tmp');
const DATA = `const data = Array.from({ length: 100 }, (_, i) => ({ x: i, y: Math.sin(i / 9) }));`;
const REACT = ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client'];

/** name → [source, externals, note]. */
const ENTRIES = {
  'Jafari Charts: LineChart (React external)': [
    `import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { LineChart } from '@startupjafari/charts';
${DATA}
createRoot(document.getElementById('app')).render(createElement(LineChart, { data, xKey: 'x', yKey: 'y', renderer: 'canvas' }));`,
    REACT,
    'library only; the app already ships React',
  ],
  'Jafari Charts: LineChart + React 19': [
    `import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { LineChart } from '@startupjafari/charts';
${DATA}
createRoot(document.getElementById('app')).render(createElement(LineChart, { data, xKey: 'x', yKey: 'y', renderer: 'canvas' }));`,
    [],
    'everything a non-React page would add',
  ],
  'Chart.js: line (tree-shaken registration)': [
    `import { Chart, LineController, LineElement, PointElement, LinearScale, Tooltip } from 'chart.js';
Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);
${DATA}
new Chart(document.getElementById('c'), { type: 'line', data: { datasets: [{ data }] }, options: { scales: { x: { type: 'linear' } } } });`,
    [],
    '',
  ],
  'Chart.js: chart.js/auto': [
    `import Chart from 'chart.js/auto';
${DATA}
new Chart(document.getElementById('c'), { type: 'line', data: { datasets: [{ data }] }, options: { scales: { x: { type: 'linear' } } } });`,
    [],
    'every controller, scale and plugin',
  ],
  'ECharts: line (echarts/core, tree-shaken)': [
    `import { init, use } from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);
${DATA}
init(document.getElementById('c')).setOption({ xAxis: { type: 'value' }, yAxis: {}, tooltip: {}, series: [{ type: 'line', data: data.map((d) => [d.x, d.y]) }] });`,
    [],
    '',
  ],
  'ECharts: full import': [
    `import * as echarts from 'echarts';
${DATA}
echarts.init(document.getElementById('c')).setOption({ xAxis: { type: 'value' }, yAxis: {}, series: [{ type: 'line', data: data.map((d) => [d.x, d.y]) }] });`,
    [],
    'every chart type and component',
  ],
  'uPlot: line': [
    `import uPlot from 'uplot';
${DATA}
new uPlot({ width: 600, height: 300, scales: { x: { time: false } }, series: [{}, { stroke: 'blue' }] }, [data.map((d) => d.x), data.map((d) => d.y)], document.body);`,
    [],
    'whole library (no tree shaking); its small stylesheet not included',
  ],
};

const kb = (n) => Math.round((n / 1024) * 10) / 10;

export async function measureBundles() {
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const rows = [];
  for (const [name, [source, external, note]] of Object.entries(ENTRIES)) {
    const id = name.replace(/[^a-z0-9]+/gi, '-');
    const entry = join(tmp, `${id}.js`);
    writeFileSync(entry, `${source}\n`);
    const outDir = join(tmp, id);
    await build({
      root: here,
      logLevel: 'silent',
      configFile: false,
      build: {
        outDir,
        emptyOutDir: true,
        minify: true,
        modulePreload: false,
        rollupOptions: {
          input: entry,
          external,
          output: { entryFileNames: 'out.js', chunkFileNames: 'chunk-[name].js' },
        },
      },
    });
    const code = readFileSync(join(outDir, 'out.js'));
    const lazy = readdirSync(outDir)
      .filter((f) => f.startsWith('chunk-'))
      .map((f) => readFileSync(join(outDir, f)));
    const lazyGz = lazy.reduce((s, c) => s + gzipSync(c, { level: 9 }).length, 0);
    rows.push({
      app: name,
      minKB: kb(code.length),
      gzipKB: kb(gzipSync(code, { level: 9 }).length),
      lazyGzipKB: lazy.length ? kb(lazyGz) : 0,
      note,
    });
  }
  rmSync(tmp, { recursive: true, force: true });
  return rows;
}

if (import.meta.url === `file://${process.argv[1]}`) console.table(await measureBundles());
