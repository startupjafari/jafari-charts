// The browser half of the Benchmark Lab. Runs inside mcr.microsoft.com/playwright (see run.mjs)
// so the browser, fonts and system libraries are the same on every machine; serves the built
// pages from a private port inside the container and drives them through `window.__cmp`.
// Usage (normally via run.mjs / targets.mjs): node benchmarks/compare/runner.mjs <plan.json> <out.json>
/* global window, document */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, totalmem } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { CONDITIONS, VARIANTS } from './matrix.mjs';

const [planPath, outPath] = process.argv.slice(2);
if (!planPath || !outPath) {
  console.error('usage: runner.mjs <plan.json> <out.json>');
  process.exit(2);
}
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
const dist = resolve(import.meta.dirname, 'dist');
const PHASE_MS = plan.phaseMs ?? 3000;
const TIMEOUT_MS = plan.timeoutMs ?? 180_000;
const V = { ...VARIANTS, ...plan.variants };

// ---------- static server (container-local port, nothing on the host) ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = join(dist, path);
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const pageUrl = (cell) =>
  `${BASE}/pages/${V[cell.variant].lib}/index.html?chart=${cell.chart}&points=${cell.points}&charts=${cell.charts}&renderer=${V[cell.variant].renderer}`;

// ---------- helpers ----------
const withTimeout = (promise, ms, what) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout: ${what}`)), ms)),
  ]);
const median = (a) => {
  const s = a.filter(Number.isFinite).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

async function heapMB(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  // V8 heap + Blink (DOM) heap + ArrayBuffer backing stores: typed arrays live outside V8.
  const u = await cdp.send('Runtime.getHeapUsage');
  return (u.usedSize + (u.embedderHeapUsedSize ?? 0) + (u.backingStorageSize ?? 0)) / 1048576;
}
async function metrics(cdp) {
  const { metrics: list } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(list.map((m) => [m.name, m.value]));
}
/** A page that did not even load: record it and carry on with the next cell. */
const failure = (error) => ({ error: String(error?.message ?? error).slice(0, 200) });
const blocking = (tasks) => tasks.reduce((sum, d) => sum + Math.max(0, d - 50), 0);

let browser = null;
async function launch(condition) {
  browser = await chromium.launch({ args: CONDITIONS[condition].args });
}

async function openPage(condition, cell) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const rate = CONDITIONS[condition].cpu;
  if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.goto(pageUrl(cell));
  await page.waitForFunction(() => Boolean(window.__cmp), null, { timeout: 60_000 });
  const call = (fn, ...args) =>
    withTimeout(
      page.evaluate(([f, a]) => window.__cmp[f](...a), [fn, args]),
      TIMEOUT_MS,
      fn,
    );
  return { context, page, cdp, call };
}

async function closeQuietly(context, condition) {
  try {
    await withTimeout(context.close(), 15_000, 'close');
  } catch {
    // A page stuck in a long task: restart the browser so later cells start clean.
    await browser.close().catch(() => {});
    await launch(condition);
  }
}

async function probe(condition) {
  const { context, page, call } = await openPage(condition, {
    variant: 'uplot',
    chart: 'line',
    points: 1000,
    charts: 1,
  });
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return { webgl: 'unavailable' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      webgl: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'no debug info',
      vendor: ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)) : '',
    };
  });
  const idle = await call('idle', 2000);
  const userAgent = await page.evaluate(() => navigator.userAgent);
  await closeQuietly(context, condition);
  return { ...gpu, idleFps: r1(idle.fps), userAgent, browser: browser.version() };
}

// ---------- one measurement ----------
async function measure(condition, cell) {
  const { context, cdp, call } = await openPage(condition, cell);
  const out = {};
  try {
    await call('warmup');
    const heapBase = await heapMB(cdp);
    await call('longTasks');
    out.mountMs = r1(await call('mount'));
    const mountTasks = await call('longTasks');
    out.mountLongestTaskMs = r1(Math.max(0, ...mountTasks));
    out.heapMB = r1((await heapMB(cdp)) - heapBase);
    const updates = [];
    for (let k = 0; k < 3; k++) updates.push(await call('update', k + 2));
    out.updateMs = r1(median(updates));
    for (const phase of ['pan', 'stream']) {
      await call('longTasks');
      const m0 = await metrics(cdp);
      const stats = await call(phase, PHASE_MS);
      const m1 = await metrics(cdp);
      const tasks = await call('longTasks');
      const wall = (m1.Timestamp - m0.Timestamp) * 1000;
      const d = (k) => ((m1[k] ?? 0) - (m0[k] ?? 0)) * 1000;
      out[phase] = {
        fps: r1(stats.fps),
        p95FrameMs: r1(stats.p95FrameMs),
        maxFrameMs: r1(stats.maxFrameMs),
        slowFrames: stats.slowFrames,
        frames: stats.frames,
        longTasks: tasks.length,
        blockingMs: r1(blocking(tasks)),
        scriptMs: r1(d('ScriptDuration')),
        layoutMs: r1(d('LayoutDuration') + d('RecalcStyleDuration')),
        // Main-thread task time not spent in script or layout: paint, raster, GC, compositing.
        otherMs: r1(
          d('TaskDuration') - d('ScriptDuration') - d('LayoutDuration') - d('RecalcStyleDuration'),
        ),
        busyPct: r1((d('TaskDuration') / wall) * 100),
      };
    }
    out.unmountMs = r1(await call('unmount'));
  } catch (error) {
    out.error = String(error.message ?? error).slice(0, 200);
  }
  await closeQuietly(context, condition);
  return out;
}

async function leak(cell, cycles) {
  const { context, cdp, call, page } = await openPage('normal', cell);
  const out = {};
  try {
    await call('warmup');
    await call('mount');
    await call('unmount');
    const base = await heapMB(cdp);
    const nodes0 = await page.evaluate(() => document.querySelectorAll('*').length);
    for (let k = 0; k < cycles; k++) {
      await call('mount');
      await call('unmount');
    }
    out.retainedMB = r1((await heapMB(cdp)) - base);
    out.domNodesAfter = (await page.evaluate(() => document.querySelectorAll('*').length)) - nodes0;
  } catch (error) {
    out.error = String(error.message ?? error).slice(0, 200);
  }
  await closeQuietly(context, 'normal');
  return out;
}

// ---------- main ----------
const results = {
  meta: {
    date: new Date().toISOString(),
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    memoryGB: Math.round(totalmem() / 1e9),
    node: process.version,
    runs: plan.runs,
    phaseMs: PHASE_MS,
    viewport: '1280×1000, DPR 1',
    ...plan.meta,
  },
  conditions: {},
  cells: [],
  leak: [],
};
const save = () => writeFileSync(outPath, `${JSON.stringify(results, null, 1)}\n`);
const started = Date.now();
const elapsed = () => `${Math.round((Date.now() - started) / 1000)}s`;

for (const [condition, cells] of Object.entries(plan.conditions)) {
  await launch(condition);
  results.conditions[condition] = await probe(condition);
  console.log(`[${elapsed()}] ${condition}: ${JSON.stringify(results.conditions[condition])}`);
  const entries = cells.map((cell) => ({ condition, ...cell, runs: [] }));
  results.cells.push(...entries);
  // Rounds: run 1 of every cell, then run 2 …, so slow drifts of the machine spread evenly.
  for (let run = 0; run < plan.runs; run++) {
    for (const entry of entries) {
      const res = await measure(condition, entry).catch(failure);
      entry.runs.push(res);
      console.log(
        `[${elapsed()}] ${condition} r${run + 1} ${entry.variant} ${entry.chart} ${entry.points}×${entry.charts}: ` +
          (res.error
            ? res.error
            : `mount ${res.mountMs} upd ${res.updateMs} pan ${res.pan?.fps}fps stream ${res.stream?.fps}fps heap ${res.heapMB}MB`),
      );
      save();
    }
  }
  await browser.close();
}

if (plan.leak?.length) {
  await launch('normal');
  for (const cell of plan.leak) {
    const runs = [];
    for (let run = 0; run < plan.runs; run++)
      runs.push(await leak(cell, plan.leakCycles ?? 20).catch(failure));
    results.leak.push({ ...cell, cycles: plan.leakCycles ?? 20, runs });
    console.log(
      `[${elapsed()}] leak ${cell.variant} ${cell.chart} ${cell.points}×${cell.charts}: ${JSON.stringify(runs)}`,
    );
    save();
  }
  await browser.close();
}

results.meta.durationS = Math.round((Date.now() - started) / 1000);
save();
server.closeAllConnections();
server.close();
console.log(`Done in ${elapsed()} → ${outPath}`);
// Idle keep-alive sockets or browser handles must not keep the container alive.
process.exit(0);
