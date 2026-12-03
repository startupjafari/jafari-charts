// Performance targets of Jafari Charts, checked in the same lab (and container) as the
// comparison. Exits non-zero when a target fails, so CI can run it (optionally).
//
//   pnpm bench:targets [--renderer=canvas|auto|webgl] [--runs=3] [--skip-build] [--no-docker]
//                      [--from-raw]  (re-check the last run without measuring again)
//
// Single chart, 960 × 400, normal condition, median of the runs:
// - 10k points: easy — first render and data update ≤ 100 ms, pan/zoom ≥ 55 FPS.
// - 100k points: smooth — pan/zoom ≥ 50 FPS, first render ≤ 500 ms.
// - 1M points (line/area, drawn through aggregation): usable — first render ≤ 1 s,
//   data update ≤ 500 ms, pan/zoom ≥ 20 FPS.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { VARIANTS } from './matrix.mjs';
import { stat } from './report.mjs';
import { buildPages, parseArgs, runBrowser, versions } from './run.mjs';

export const TARGETS = [
  {
    name: '10k: easy',
    points: 10_000,
    charts: ['line', 'area', 'bar', 'scatter'],
    limits: [
      ['mountMs', '<=', 100],
      ['updateMs', '<=', 100],
      ['pan.fps', '>=', 55],
    ],
  },
  {
    name: '100k: smooth',
    points: 100_000,
    charts: ['line', 'area', 'scatter'],
    limits: [
      ['pan.fps', '>=', 50],
      ['mountMs', '<=', 500],
    ],
  },
  {
    name: '1M: usable (aggregation)',
    points: 1_000_000,
    charts: ['line', 'area'],
    limits: [
      ['mountMs', '<=', 1000],
      ['updateMs', '<=', 500],
      ['pan.fps', '>=', 20],
    ],
  },
];

const args = parseArgs(process.argv.slice(2));
const renderer = String(args.renderer ?? 'canvas');
const variant = `jafari-${renderer}`;
VARIANTS[variant] ??= { lib: 'jafari', renderer, label: `Jafari (${renderer})` };
const condition = String(args.condition ?? 'normal');

const resultsDir = resolve(import.meta.dirname, '..', 'results');
const cells = TARGETS.flatMap((t) =>
  t.charts.map((chart) => ({ variant, chart, points: t.points, charts: 1 })),
);
if (!args['from-raw']) buildPages({ skipBuild: Boolean(args['skip-build']) });
const raw = args['from-raw']
  ? JSON.parse(readFileSync(join(resultsDir, 'targets.raw.json'), 'utf8'))
  : runBrowser(
      {
        runs: Number(args.runs ?? 3),
        phaseMs: 3000,
        conditions: { [condition]: cells },
        leak: [],
        meta: { profile: 'targets', versions: versions(), variants: [variant] },
        variants: { [variant]: VARIANTS[variant] },
      },
      'targets.raw.json',
      { noDocker: Boolean(args['no-docker']) },
    );

const rows = [];
let failed = 0;
for (const t of TARGETS) {
  for (const chart of t.charts) {
    const cell = raw.cells.find((c) => c.chart === chart && c.points === t.points);
    for (const [path, op, limit] of t.limits) {
      const s = cell ? stat(cell.runs, path) : null;
      const value = s?.median ?? null;
      const ok = value !== null && (op === '<=' ? value <= limit : value >= limit);
      if (!ok) failed++;
      rows.push({
        target: t.name,
        chart,
        metric: path,
        limit: `${op} ${limit}`,
        median: value,
        spread: s ? `${s.min}–${s.max}` : (cell?.runs.find((r) => r.error)?.error ?? 'no data'),
        status: ok ? 'ok' : 'FAIL',
      });
    }
  }
}
console.table(rows);
writeFileSync(
  join(resultsDir, 'targets.json'),
  `${JSON.stringify({ meta: raw.meta, condition, renderer, rows }, null, 1)}\n`,
);
if (failed) {
  console.error(`${failed} target check(s) failed (${variant}, ${condition}).`);
  process.exit(1);
}
console.log(`All targets met (${variant}, ${condition}).`);
