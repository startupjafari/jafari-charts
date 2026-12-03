// Packs every publishable package, verifies tarball contents and manifests, then
// installs the tarballs into a fresh project and, with React 19 and React 18:
// imports and server-renders from them (smoke.mjs) and type-checks an import of
// every exported subpath with moduleResolution node16 and bundler (types.ts).
import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
// Vue and Svelte adapters last: they peer-depend on @startupjafari/charts.
const packages = [
  'core',
  'themes',
  'canvas',
  'webgl',
  'export',
  'react',
  'charts',
  'vue',
  'svelte',
];
const work = mkdtempSync(join(tmpdir(), 'jc-pack-'));
const tarballs = {};
const subpaths = []; // every JS subpath of every package (incl. charts-core/internal), for the type check
const problems = [];
const run = (cmd, cwd) => {
  try {
    return execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  } catch (error) {
    console.error(`pack-check: \`${cmd}\` failed\n${error.stdout ?? ''}${error.stderr ?? ''}`);
    process.exit(1);
  }
};
const keys = (exports) =>
  Object.keys(exports ?? {})
    .sort()
    .join(', ');

for (const dir of packages) {
  const pkgDir = join(root, 'packages', dir);
  const out = join(work, 'tgz');
  mkdirSync(out, { recursive: true });
  run(`pnpm pack --pack-destination ${out}`, pkgDir);
  const source = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const name = source.name;
  const file = readdirSync(out).find(
    (f) =>
      f.startsWith(name.replace('@', '').replace('/', '-')) &&
      !Object.values(tarballs).includes(join(out, f)),
  );
  const tgz = join(out, file);
  tarballs[name] = tgz;
  const files = run(`tar -tzf ${tgz}`).split('\n').filter(Boolean);
  const read = (f) => run(`tar -xzOf ${tgz} package/${f}`);
  const manifest = JSON.parse(read('package.json'));
  const check = (ok, msg) => ok || problems.push(`${name}: ${msg}`);
  check(files.includes('package/README.md'), 'README.md missing');
  check(files.includes('package/LICENSE'), 'LICENSE missing');
  check(
    !files.some((f) => f.includes('/src/') || /\.(test|spec)\.|\/test\//.test(f)),
    'contains sources or tests',
  );
  check(!JSON.stringify(manifest).includes('workspace:'), 'workspace: ranges not rewritten');
  check(
    !JSON.stringify(manifest.exports).includes('@startupjafari/source'),
    'development export condition leaked',
  );
  check(
    keys(source.exports) === keys(source.publishConfig?.exports),
    `exports (${keys(source.exports)}) and publishConfig.exports (${keys(source.publishConfig?.exports)}) differ`,
  );
  for (const [sub, target] of Object.entries(manifest.exports)) {
    const targets = typeof target === 'string' ? [target] : Object.values(target);
    for (const t of targets)
      check(
        files.includes(`package/${t.replace('./', '')}`),
        `export ${sub} → ${t} not in tarball`,
      );
    if (typeof target !== 'string') {
      check(Object.keys(target)[0] === 'types', `export ${sub}: "types" must come first`);
      subpaths.push(name + sub.slice(1));
    }
  }
  // Source maps carry their sources (the tarball has no src/).
  for (const map of files.filter((f) => f.endsWith('.map'))) {
    const { sources = [], sourcesContent = [] } = JSON.parse(read(map.slice('package/'.length)));
    check(
      sources.every((_, i) => typeof sourcesContent[i] === 'string'),
      `${map} lacks sourcesContent`,
    );
  }
  // React component modules are client modules; barrels stay directive-free (vite.config.ts).
  if (dir === 'react') {
    for (const f of files.filter((f) => f.endsWith('.js'))) {
      const barrel = f === 'package/dist/index.js' || f.startsWith('package/dist/entries/');
      const client = read(f.slice('package/'.length)).startsWith('"use client";');
      check(client !== barrel, `${f}: ${barrel ? 'unexpected' : 'missing'} "use client"`);
    }
  }
  const kb = (readFileSync(tgz).length / 1024).toFixed(1);
  console.log(`${name.padEnd(24)} ${String(files.length).padStart(4)} files  ${kb} KB packed`);
}

if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}

// Consumer: install the tarballs + React from the registry.
const app = join(work, 'app');
mkdirSync(app);
const local = Object.fromEntries(Object.entries(tarballs).map(([n, t]) => [n, `file:${t}`]));
// Overrides point the packages' dependencies on each other at the tarballs. The umbrella
// package is only a peer (of the Vue and Svelte adapters), which the root dependency
// satisfies; npm 11 fails with ERESOLVE when a peer is overridden.
const overrides = Object.fromEntries(
  Object.entries(local).filter(([n]) => n !== '@startupjafari/charts'),
);
const writeManifest = (react) =>
  writeFileSync(
    join(app, 'package.json'),
    JSON.stringify(
      {
        name: 'consumer',
        private: true,
        type: 'module',
        dependencies: {
          ...local,
          react: `^${react}`,
          'react-dom': `^${react}`,
          '@types/react': `^${react}`,
        },
        overrides,
      },
      null,
      2,
    ),
  );
writeManifest('19.0.0');
writeFileSync(
  join(app, 'smoke.mjs'),
  `import { createLinearScale, lttb } from '@startupjafari/charts-core';
import * as core from '@startupjafari/charts-core';
import * as umbrellaCore from '@startupjafari/charts/core';
import { buildPieModel } from '@startupjafari/charts-core/internal';
import { LineChart, DonutChart, BarChart, DrillDown } from '@startupjafari/charts';
import { DrillDown as DrillDownEntry } from '@startupjafari/charts-react/drilldown';
import { toCsv } from '@startupjafari/charts/export';
import { watermarkPlugin } from '@startupjafari/charts';
import { createChart, CHART_TYPES } from '@startupjafari/charts/vanilla';
import { JafariChart } from '@startupjafari/charts-vue';
import { chart } from '@startupjafari/charts-svelte';
import { createElement as h, version } from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'node:fs';
const s = createLinearScale({ domain: [0, 10], range: [0, 100] });
if (s.map(5) !== 50) throw new Error('core');
if (lttb([0, 1, 2, 3], [0, 1, 0, 1], 3).length !== 3) throw new Error('lttb');
// Engine internals come only from the /internal subpath, never from the public entries.
if (typeof buildPieModel !== 'function') throw new Error('core/internal');
if ('buildPieModel' in core || 'buildPieModel' in umbrellaCore) throw new Error('internals in public core');
if (umbrellaCore.createLinearScale !== createLinearScale) throw new Error('charts/core: two copies');
const html = renderToString(h(LineChart, { data: [{ d: '2025-01-01', v: 1 }, { d: '2025-01-02', v: 2 }], xKey: 'd', yKey: 'v' }));
if (!html.includes('<svg')) throw new Error('ssr');
const donut = renderToString(h(DonutChart, { data: [{ k: 'a', v: 1 }], labelKey: 'k', valueKey: 'v' }));
if (!donut.includes('jc-root')) throw new Error('donut');
if (DrillDown !== DrillDownEntry) throw new Error('drilldown: two copies');
const tree = [{ name: 'Engineering', value: 2, children: [{ name: 'CS', value: 2 }] }];
const drill = renderToString(h(DrillDownEntry, {
  data: tree,
  defaultPath: ['Engineering'],
  render: ({ items }) => h(BarChart, { data: items, xKey: 'name', yKey: 'value' }),
}));
if (!drill.includes('jc-drilldown') || !drill.includes('<svg')) throw new Error('drilldown ssr');
if (!toCsv([{ a: 1 }]).includes('a')) throw new Error('csv');
const marked = renderToString(h(LineChart, { data: [{ d: 'a', v: 1 }], xKey: 'd', yKey: 'v', plugins: [watermarkPlugin({ text: 'Draft' })] }));
if (!marked.includes('jc-watermark')) throw new Error('plugins ssr');
if (typeof createChart !== 'function' || CHART_TYPES.length !== 31) throw new Error('vanilla');
if (JafariChart.name !== 'JafariChart' || typeof chart !== 'function') throw new Error('vue/svelte adapters');
const css = (spec) => readFileSync(new URL(import.meta.resolve(spec)), 'utf8');
const styles = css('@startupjafari/charts/styles.css');
if (!styles.includes('.jc-root{')) throw new Error('styles.css');
if (styles !== css('@startupjafari/charts-themes/styles.css')) throw new Error('styles.css differ');
console.log(\`consumer smoke test (React \${version}): ok\`);
`,
);
// Every subpath resolves to declarations, and the main entry points are typed (not any).
writeFileSync(
  join(app, 'types.ts'),
  `${subpaths.map((s, i) => `import * as m${i} from '${s}';`).join('\n')}
import { createLinearScale } from '@startupjafari/charts-core';
import * as umbrellaCore from '@startupjafari/charts/core';
import { buildPieModel } from '@startupjafari/charts-core/internal';
import { LineChart, DrillDown, type CartesianChartProps } from '@startupjafari/charts';
import { DrillDown as DrillDownEntry } from '@startupjafari/charts-react/drilldown';
import { createElement } from 'react';

type Row = { d: string; v: number };

type IsAny<T> = 0 extends 1 & T ? true : false;
export const modules = [${subpaths.map((_, i) => `m${i}`).join(', ')}];
export const typed: [IsAny<typeof LineChart>, IsAny<typeof DrillDown>, IsAny<typeof DrillDownEntry>] =
  [false, false, false];
export const mapped: number = createLinearScale({ domain: [0, 10], range: [0, 100] }).map(5);
// The umbrella /core is the public API only; internals are typed under charts-core/internal.
export const noInternals: 'buildPieModel' extends keyof typeof umbrellaCore ? never : true = true;
export const internalTyped: IsAny<typeof buildPieModel> = false;
const props: CartesianChartProps<Row> = { data: [{ d: 'x', v: 1 }], xKey: 'd', yKey: 'v' };
export const element = createElement(LineChart<Row>, props);
`,
);
const compilerOptions = {
  strict: true,
  noEmit: true,
  skipLibCheck: false, // declaration files of the packages are checked too
  target: 'ES2022',
  lib: ['ES2022', 'DOM', 'DOM.Iterable'],
  types: [],
};
for (const [file, extra] of [
  ['tsconfig.node16.json', { module: 'node16', moduleResolution: 'node16' }],
  ['tsconfig.bundler.json', { module: 'esnext', moduleResolution: 'bundler' }],
])
  writeFileSync(
    join(app, file),
    JSON.stringify({ compilerOptions: { ...compilerOptions, ...extra }, files: ['types.ts'] }),
  );

const tsc = `node ${join(root, 'node_modules/typescript/bin/tsc')}`;
const consumer = (react) => {
  console.log(run('node smoke.mjs', app).trim());
  run(`${tsc} -p tsconfig.node16.json`, app);
  run(`${tsc} -p tsconfig.bundler.json`, app);
  console.log(
    `consumer type check (React ${react}, node16 + bundler, ${subpaths.length} subpaths): ok`,
  );
};
run('npm install --no-audit --no-fund --loglevel=error', app);
consumer(19);
// A fresh install with React 18: updating React in place makes npm 11 re-resolve the
// adapters' peer on the umbrella package from the registry.
writeManifest('18.2.0');
rmSync(join(app, 'node_modules'), { recursive: true, force: true });
rmSync(join(app, 'package-lock.json'), { force: true });
run('npm install --no-audit --no-fund --loglevel=error', app);
consumer(18);
rmSync(work, { recursive: true, force: true });
