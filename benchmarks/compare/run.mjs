// Benchmark Lab: Jafari Charts vs Chart.js, ECharts and uPlot under identical conditions.
//
//   pnpm bench:compare                      full matrix, 3 runs (takes a few hours)
//   pnpm bench:compare --quick              smoke test of the whole pipeline (minutes)
//   options: --runs=N --conditions=normal,cpu4 --variants=jafari-canvas,uplot
//            --skip-build --no-docker (browsers installed on the host, e.g. CI)
//            --report-only (re-render COMPARE.md from benchmarks/results/compare.json)
//            --from-raw (finish an interrupted run: report what compare.raw.json holds)
//
// Builds the packages and the four library pages on the host, measures bundle sizes, then
// runs the browser part inside mcr.microsoft.com/playwright (same image as the visual tests)
// so browser, fonts and system libraries match everywhere. Results:
// benchmarks/results/compare.json and benchmarks/results/COMPARE.md.
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { measureBundles } from './bundle.mjs';
import { CONDITIONS, VARIANTS, leakPlan, plan } from './matrix.mjs';
import { writeReport } from './report.mjs';

export const IMAGE = 'mcr.microsoft.com/playwright:v1.64.1-noble';
const here = resolve(import.meta.dirname);
const root = resolve(here, '..', '..');
const resultsDir = join(root, 'benchmarks', 'results');

export function parseArgs(argv) {
  const args = {};
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) args[m[1]] = m[2] ?? true;
  }
  return args;
}

/** Versions of the libraries as installed for the lab. */
export function versions() {
  const require = createRequire(join(here, 'package.json'));
  const version = (name) => {
    let dir = dirname(require.resolve(name));
    while (
      !existsSync(join(dir, 'package.json')) ||
      readJson(join(dir, 'package.json')).name !== name
    )
      dir = dirname(dir);
    return readJson(join(dir, 'package.json')).version;
  };
  return {
    jafari: version('@startupjafari/charts'),
    chartjs: version('chart.js'),
    echarts: version('echarts'),
    uplot: version('uplot'),
    react: version('react'),
  };
}
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

/** True when the installed (built) Jafari declares a WebGL renderer in its public types. */
export function hasWebgl() {
  const dist = join(root, 'packages', 'react', 'dist');
  if (!existsSync(dist)) return false;
  const files = readdirSync(dist, { recursive: true }).filter((f) => String(f).endsWith('.d.ts'));
  return files.some((f) =>
    /type Renderer\s*=[^;]*'webgl'/.test(readFileSync(join(dist, f), 'utf8')),
  );
}

/** Builds the packages (dist, as published) and the library pages. */
export function buildPages({ skipBuild }) {
  if (!skipBuild) {
    console.log('Building packages…');
    execSync('pnpm build', { cwd: root, stdio: 'ignore' });
  }
  console.log('Building the library pages (production)…');
  execSync('pnpm --filter @startupjafari/charts-benchmarks-compare build', {
    cwd: root,
    stdio: 'ignore',
  });
}

/** Runs runner.mjs with `planObj`, in the Playwright image unless `noDocker`. */
export function runBrowser(planObj, outFile, { noDocker }) {
  mkdirSync(resultsDir, { recursive: true });
  const planFile = join(resultsDir, `${outFile.replace(/(\.raw)?\.json$/, '')}.plan.raw.json`);
  const outPath = join(resultsDir, outFile);
  writeFileSync(planFile, JSON.stringify(planObj));
  const runner = join(here, 'runner.mjs');
  if (noDocker) {
    execFileSync(process.execPath, [runner, planFile, outPath], { cwd: root, stdio: 'inherit' });
  } else {
    const inside = (p) => `/work/${relative(root, p)}`;
    const uid = execSync('id -u').toString().trim();
    const gid = execSync('id -g').toString().trim();
    execFileSync(
      'docker',
      [
        'run',
        '--rm',
        '--init',
        '--ipc=host',
        '--user',
        `${uid}:${gid}`,
        '-e',
        'HOME=/tmp',
        '-v',
        `${root}:/work`,
        '-w',
        '/work',
        IMAGE,
        'node',
        inside(runner),
        inside(planFile),
        inside(outPath),
      ],
      { stdio: 'inherit' },
    );
  }
  return readJson(outPath);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const jsonPath = join(resultsDir, 'compare.json');
  if (args['report-only']) {
    writeReport(readJson(jsonPath), resultsDir);
    return;
  }
  if (args['from-raw']) {
    const raw = readJson(join(resultsDir, 'compare.raw.json'));
    // A run stopped mid-cell leaves a "page closed" error that is not a measurement.
    for (const c of raw.cells)
      c.runs = c.runs.filter((r) => !/has been closed/.test(r.error ?? ''));
    raw.cells = raw.cells.filter((c) => c.runs.length);
    raw.meta.interrupted = true;
    raw.bundles = await measureBundles();
    writeFileSync(jsonPath, `${JSON.stringify(raw, null, 1)}\n`);
    writeReport(raw, resultsDir);
    return;
  }
  const profile = args.quick ? 'quick' : 'full';
  buildPages({ skipBuild: Boolean(args['skip-build']) });

  let variants = Object.keys(VARIANTS).filter((v) => v !== 'jafari-webgl' || hasWebgl());
  if (args.variants) variants = String(args.variants).split(',');
  const conditions = args.conditions
    ? String(args.conditions).split(',')
    : profile === 'quick'
      ? ['normal', 'cpu4']
      : Object.keys(CONDITIONS);
  const runs = Number(args.runs ?? (profile === 'quick' ? 1 : 3));

  console.log('Measuring bundle sizes…');
  const bundles = await measureBundles();

  const planObj = {
    runs,
    phaseMs: 3000,
    leakCycles: 20,
    conditions: plan(profile, { variants, conditions }),
    leak: conditions.includes('normal') ? leakPlan(profile, variants) : [],
    meta: {
      profile,
      versions: versions(),
      variants,
      webglVariant: variants.includes('jafari-webgl'),
    },
  };
  const cells = Object.values(planObj.conditions).reduce((n, c) => n + c.length, 0);
  console.log(
    `Running ${cells} cells × ${runs} run(s) + ${planObj.leak.length} leak checks ` +
      `(${conditions.join(', ')}) in ${args['no-docker'] ? 'the host browser' : IMAGE}…`,
  );
  const raw = runBrowser(planObj, 'compare.raw.json', { noDocker: Boolean(args['no-docker']) });
  raw.bundles = bundles;
  writeFileSync(jsonPath, `${JSON.stringify(raw, null, 1)}\n`);
  writeReport(raw, resultsDir);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
