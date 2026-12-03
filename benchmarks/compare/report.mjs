// Renders benchmarks/results/COMPARE.md from the lab's JSON. Every measured cell appears;
// the "Jafari loses" list is generated from the numbers, not picked by hand.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONDITIONS, VARIANTS } from './matrix.mjs';

const ORDER = Object.keys(VARIANTS);
const isJafari = (v) => VARIANTS[v]?.lib === 'jafari';

/** Metric path → [label, better ('lo' | 'hi'), unit]. */
export const METRICS = {
  mountMs: ['First render, ms', 'lo', 'ms'],
  updateMs: ['Data update, ms', 'lo', 'ms'],
  'pan.fps': ['Pan/zoom FPS (3 s)', 'hi', 'fps'],
  'stream.fps': ['Live-append FPS (3 s)', 'hi', 'fps'],
  // At the 60 FPS ceiling, the busy share shows the headroom left.
  'pan.busyPct': ['Main thread busy during pan/zoom, %', 'lo', '%'],
  heapMB: ['Memory of the charts after GC (JS + DOM + ArrayBuffers), MB', 'lo', 'MB'],
};

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
const sorted = (a) => a.filter(Number.isFinite).sort((x, y) => x - y);

/** Median and spread (min, max) of one metric over a cell's runs. */
export function stat(runs, path) {
  const values = sorted(runs.filter((r) => !r.error).map((r) => get(r, path)));
  if (!values.length) return null;
  return {
    median: values[Math.floor(values.length / 2)],
    min: values[0],
    max: values.at(-1),
    n: values.length,
  };
}

const fmtNum = (v) => (v >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString());
const fmtStat = (s) =>
  !s
    ? '—'
    : s.n > 1 && s.max !== s.min
      ? `${fmtNum(s.median)} ±${fmtNum((s.max - s.min) / 2)}`
      : fmtNum(s.median);
const kLabel = (n) => (n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}k` : String(n));
export const scenarioLabel = (c) =>
  `${c.chart} ${kLabel(c.points)}${c.charts > 1 ? ` × ${c.charts} charts` : ''}`;
const scenarioKey = (c) => `${c.chart}|${c.points}|${c.charts}`;

const table = (head, rows) =>
  [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');

function errorOf(cell) {
  const errs = cell.runs.filter((r) => r.error);
  if (!errs.length) return null;
  return `${errs.length}/${cell.runs.length} failed (${errs[0].error})`;
}

/** Scenario rows × variant columns for one metric; the best median is bold. */
function pivot(cells, path) {
  const [, better] = METRICS[path];
  const variants = ORDER.filter((v) => cells.some((c) => c.variant === v));
  const scenarios = [...new Map(cells.map((c) => [scenarioKey(c), c])).values()];
  const rows = scenarios.map((s) => {
    const row = variants.map((v) => {
      const cell = cells.find((c) => c.variant === v && scenarioKey(c) === scenarioKey(s));
      if (!cell) return { text: 'not run' };
      const st = stat(cell.runs, path);
      if (!st) return { text: cell.runs.some((r) => r.error) ? 'failed' : '—' };
      return { text: fmtStat(st), value: st.median };
    });
    const values = row.map((r) => r.value).filter(Number.isFinite);
    const best = values.length
      ? better === 'lo'
        ? Math.min(...values)
        : Math.max(...values)
      : NaN;
    return [scenarioLabel(s), ...row.map((r) => (r.value === best ? `**${r.text}**` : r.text))];
  });
  return table(['scenario', ...variants.map((v) => VARIANTS[v].label)], rows);
}

/** Every scenario × metric where the best Jafari variant trails the best competitor. */
export function comparisons(cells) {
  const out = { loses: [], wins: [] };
  const scenarios = [...new Map(cells.map((c) => [scenarioKey(c), c])).values()];
  for (const s of scenarios) {
    const group = cells.filter((c) => scenarioKey(c) === scenarioKey(s));
    for (const [path, [label, better, unit]] of Object.entries(METRICS)) {
      const best = (list) => {
        let pick = null;
        for (const c of list) {
          const st = stat(c.runs, path);
          if (!st) continue;
          if (!pick || (better === 'lo' ? st.median < pick.v : st.median > pick.v))
            pick = { v: st.median, variant: c.variant };
        }
        return pick;
      };
      const j = best(group.filter((c) => isJafari(c.variant)));
      const o = best(group.filter((c) => !isJafari(c.variant)));
      if (!j || !o) continue;
      const ratio = better === 'lo' ? j.v / o.v : o.v / j.v; // > 1: Jafari is worse
      const diff = Math.abs(j.v - o.v);
      const meaningful = diff >= ({ fps: 3, MB: 1, '%': 5 }[unit] ?? 5);
      const entry = { scenario: scenarioLabel(s), metric: label, jafari: j, other: o, ratio, unit };
      if (ratio > 1.1 && meaningful) out.loses.push(entry);
      else if (ratio < 1 / 1.1 && meaningful) out.wins.push(entry);
    }
  }
  return out;
}

const describe = (e) =>
  `${e.scenario} — ${e.metric}: ${VARIANTS[e.jafari.variant].label} ${fmtNum(e.jafari.v)} ${e.unit} vs ${VARIANTS[e.other.variant].label} ${fmtNum(e.other.v)} ${e.unit}`;

function cpuTable(cells) {
  const rows = cells.map((c) => {
    const p = (k) => fmtStat(stat(c.runs, k));
    return [
      scenarioLabel(c),
      VARIANTS[c.variant].label,
      p('pan.p95FrameMs'),
      p('pan.busyPct'),
      p('pan.scriptMs'),
      p('pan.layoutMs'),
      p('pan.otherMs'),
      p('pan.blockingMs'),
      p('stream.p95FrameMs'),
      p('stream.busyPct'),
      p('stream.blockingMs'),
      p('mountLongestTaskMs'),
      p('unmountMs'),
      errorOf(c) ?? '',
    ];
  });
  return table(
    [
      'scenario',
      'library',
      'pan p95 frame ms',
      'pan main-thread busy %',
      'pan script ms',
      'pan layout+style ms',
      'pan other ms',
      'pan blocking ms',
      'stream p95 frame ms',
      'stream busy %',
      'stream blocking ms',
      'mount longest task ms',
      'unmount ms',
      'errors',
    ],
    rows,
  );
}

export function writeReport(raw, dir) {
  const m = raw.meta;
  const v = m.versions ?? {};
  const md = [];
  const counts = raw.cells.map((c) => c.runs.length);
  const runsText =
    Math.min(...counts) === Math.max(...counts)
      ? `${Math.min(...counts)} run(s) per cell`
      : `${Math.min(...counts)}–${Math.max(...counts)} runs per cell (of ${m.runs} planned)`;
  md.push('# Benchmark Lab: Jafari Charts vs Chart.js, ECharts, uPlot\n');
  md.push(
    `Generated ${m.date} · profile \`${m.profile}\` · ${runsText}, median ±half-range · ` +
      `${m.cpu} (${m.cores} cores, ${m.memoryGB} GB) · ${m.viewport}${m.durationS ? ` · run took ${Math.round(m.durationS / 60)} min` : ''}\n`,
  );
  md.push(
    `Versions: Jafari Charts ${v.jafari} (React ${v.react}), Chart.js ${v.chartjs}, ECharts ${v.echarts}, uPlot ${v.uplot}. ` +
      `Regenerate with \`pnpm bench:compare\`; raw numbers of every run are in \`compare.json\`.\n`,
  );
  if (m.interrupted)
    md.push(
      '> **Partial run.** The run was stopped before it finished; only the conditions and runs ' +
        'listed here were measured (no leak checks unless a table below says otherwise). ' +
        'Re-run `pnpm bench:compare` for the full matrix.\n',
    );
  for (const note of m.notes ?? []) md.push(`> ${note}\n`);
  md.push('## Browser and conditions\n');
  md.push(
    table(
      ['condition', 'browser', 'WebGL renderer', 'idle rAF FPS'],
      Object.entries(raw.conditions).map(([k, c]) => [
        CONDITIONS[k]?.label ?? k,
        `Chromium ${c.browser}`,
        c.webgl,
        String(c.idleFps),
      ]),
    ),
  );
  md.push(
    '\nIdle rAF FPS is the ceiling: the frame rate of an empty loop in that condition. Inside the ' +
      'container there is no GPU passthrough, so the normal condition also rasterises in software.\n',
  );

  const normal = raw.cells.filter((c) => c.condition === 'normal');
  if (normal.length) {
    const { loses, wins } = comparisons(normal);
    md.push('## Where Jafari loses (normal condition)\n');
    md.push(
      'Generated: every scenario and metric where the best Jafari renderer is more than 10% behind ' +
        'the best of the other three (and the gap is above noise: 5 ms, 3 FPS, 5 points of busy % or 1 MB).\n',
    );
    md.push(
      loses.length
        ? loses.map((e) => `- ${describe(e)} (×${fmtNum(e.ratio)})`).join('\n')
        : '- none',
    );
    md.push('\n## Where Jafari leads (normal condition)\n');
    md.push(
      wins.length
        ? wins.map((e) => `- ${describe(e)} (×${fmtNum(1 / e.ratio)})`).join('\n')
        : '- none',
    );
    md.push('');
  }

  for (const condition of Object.keys(raw.conditions)) {
    const cells = raw.cells.filter((c) => c.condition === condition);
    if (!cells.length) continue;
    md.push(`## ${CONDITIONS[condition]?.label ?? condition}\n`);
    for (const path of Object.keys(METRICS)) {
      if (path === 'heapMB' && condition !== 'normal') continue;
      md.push(`### ${METRICS[path][0]}\n`);
      md.push(pivot(cells, path));
      md.push('');
    }
    md.push(`### Frame times, CPU and long tasks (${condition})\n`);
    md.push(
      'Main-thread time during the 3 s phases from CDP `Performance.getMetrics`: script, ' +
        'layout + style recalculation, and other task time (paint, raster, GC, compositing). ' +
        'Blocking ms = sum of (long task − 50 ms).\n',
    );
    md.push(cpuTable(cells));
    md.push('');
  }

  if (raw.leak?.length) {
    md.push('## Leaks: 20 mount/unmount cycles\n');
    md.push(
      'JS heap after forced GC, after 20 cycles minus after the first cycle (one-time caches ' +
        'and JIT code settle in the first cycle). Small positive values are noise.\n',
    );
    md.push(
      table(
        ['scenario', 'library', 'retained MB', 'DOM nodes left', 'errors'],
        raw.leak.map((c) => [
          scenarioLabel(c),
          VARIANTS[c.variant].label,
          fmtStat(stat(c.runs, 'retainedMB')),
          fmtStat(stat(c.runs, 'domNodesAfter')),
          errorOf(c) ?? '',
        ]),
      ),
    );
    md.push('');
  }

  if (raw.bundles?.length) {
    md.push('## Bundle size: minimal app with one line chart\n');
    md.push(
      table(
        ['app', 'min KB', 'gzip KB', 'lazy chunks gzip KB', 'note'],
        raw.bundles.map((b) => [b.app, b.minKB, b.gzipKB, b.lazyGzipKB || '—', b.note]),
      ),
    );
    md.push(
      '\nJafari Charts is a React library, so the fair comparison depends on the app: in a React ' +
        'app React is already paid for (first row); on a page without React it is not (second row). ' +
        'The lazy chunk is the canvas renderer, loaded on first canvas use.\n',
    );
  }

  md.push(`## Method

- **Pages.** One static page per library, built by Vite in production mode
  (\`benchmarks/compare/pages/*\`); Jafari resolves to its built \`dist\`, as installed from npm.
  Each page installs the same harness (\`src/harness.ts\`) with a thin adapter over the library's
  public API (\`src/adapters/*\`), so data, sizes and scripts are identical.
- **Data.** Seeded (Park–Miller) and identical for every library: line/area/bar = random walk
  over x = index, scatter = noisy two-band cloud with increasing x. Each library gets the data
  in its own documented input form (Jafari row objects, Chart.js \`{x, y}\` with
  \`parsing: false\`, ECharts \`[x, y]\` pairs, uPlot typed-array columns), converted before any
  timing starts.
- **Configuration.** Animations off everywhere; canvas 2D for every competitor; Jafari as
  canvas, svg and auto${m.webglVariant ? ' and webgl' : ''}. Each library's documented large-data
  settings: Chart.js decimation (LTTB) for lines/areas and pre-parsed data; ECharts \`sampling:
  'lttb'\` for lines, \`large\` for bars/scatter and progressive rendering off (so every frame
  shows the whole chart, as with the others); uPlot defaults; Jafari defaults (LTTB to ~2 points
  per pixel) with straight segments (\`curve="linear"\`, like the others). Single chart
  960 × 400; dashboard 24 charts of 300 × 150 sharing one dataset. DPR 1, viewport 1280 × 1000.
- **First render** = from creating the charts to the end of the frame in which every chart has
  drawn (uPlot/Chart.js draw synchronously; ECharts until its \`finished\` event; Jafari until its
  marks are in the DOM/canvas). Before it, every page mounts and destroys one chart with the same data,
  so library code is parsed and Jafari's lazy canvas chunk is loaded — no network in the number.
- **Data update** = replace the whole dataset (new seed), median of 3. Both times start right
  after a frame and end with the frame that shows the result, so ~17 ms means "fits in one
  frame" and differences below a frame are within the measurement's resolution.
- **Pan/zoom FPS** = a 3 s requestAnimationFrame script that sets the visible x range every
  frame: zoom from 100% to 5% of the range, then pan back and forth. Through each library's
  API (Jafari \`xDomain\` / \`categoryRange\`, Chart.js scale min/max + \`update('none')\`,
  ECharts \`dataZoom\` action, uPlot \`setScale\`), so gesture handling is not measured.
- **Live-append FPS** = 3 s in which every frame appends 10 points and drops 10 (sliding window),
  using each API's normal update path (Jafari new \`data\` array, Chart.js new dataset array,
  ECharts \`setOption\`, uPlot \`setData\` on typed-array views).
- **CPU / long tasks** via CDP \`Performance.getMetrics\` and \`PerformanceObserver('longtask')\`;
  **memory** via CDP \`HeapProfiler.collectGarbage\` + \`Runtime.getHeapUsage\` (V8 heap +
  Blink/DOM heap + ArrayBuffer backing stores; charts mounted minus the same page with the data
  prepared and no chart, so the dataset itself is not counted).
- **Conditions.** Normal; no GPU (\`--disable-gpu\`, SwiftShader); weak device via CDP
  \`Emulation.setCPUThrottlingRate\` 4× and 6×. The non-normal conditions run a reduced matrix
  (canvas variants, line and scatter at 10k–1M, the line dashboard).
- **Runs.** Each run is a fresh browser context; runs are interleaved in rounds (run 1 of every
  cell, then run 2 …) so drifts of the machine spread evenly. Cells marked "not run" were
  excluded by design: SVG is not run for bars/scatter above 10k marks (one DOM node per mark;
  \`auto\` switches to canvas there); 24 × 1M-point dashboards are not run (memory).

## Caveats

- Absolute numbers depend on the machine and on other load on it; compare columns within one
  report. Headless Chromium in a container rasterises in software, which penalises fill-heavy
  drawing (areas, many bars) more than a desktop GPU would.
- The pan script measures rendering under a changing viewport, not gesture code; live-append
  uses one shape of streaming (full window replaced per frame). Libraries with an in-place
  append API could do better with code specific to them.
- Default visual output differs (axes, ticks, tooltips); each library draws its own defaults.
`);
  writeFileSync(join(dir, 'COMPARE.md'), md.join('\n'));
  console.log(`Wrote ${join(dir, 'COMPARE.md')}`);
}
