import { expect, test, type Page } from '@playwright/test';

// The WebGL2 renderer draws the same marks as the Canvas 2D renderer: its pixels must
// match within antialiasing tolerance, and without WebGL2 (or after a context loss) the
// chart falls back to canvas with complete output. Fixture: the speed-test scene
// (`#/playground/bench?chart=…&points=…&renderer=…`, mounted through `window.__bench`).

interface Pixels {
  width: number;
  height: number;
  png: string;
  /** Pixels with any alpha. */
  ink: number;
}

async function openChart(page: Page, chart: string, points: number, renderer: string) {
  await page.goto(
    `/?animation=off&chart=${chart}&points=${points}&renderer=${renderer}#/playground/bench`,
  );
  await page.waitForFunction(() => Boolean(window.__bench));
  await page.evaluate(() => window.__bench!.mount!());
  await page.locator('#bench .jc-root').first().waitFor();
}

/** The data canvas of the chart once it has been drawn (renderers load lazily). */
async function readCanvas(page: Page): Promise<Pixels> {
  const read = () =>
    page.evaluate(() => {
      const src = document.querySelector('#bench canvas.jc-canvas') as HTMLCanvasElement | null;
      if (!src || !src.width) return null;
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      ctx.drawImage(src, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let ink = 0;
      for (let i = 3; i < d.length; i += 4) if ((d[i] as number) > 0) ink++;
      return { width: c.width, height: c.height, png: c.toDataURL('image/png'), ink };
    });
  await expect.poll(async () => (await read())?.ink ?? 0, { timeout: 10_000 }).toBeGreaterThan(0);
  return (await read()) as Pixels;
}

/**
 * Compares the current chart's canvas with a reference image in the page: share of pixels
 * whose colour differs by more than `threshold` (0–255, any channel) and the ink ratio.
 */
async function compare(page: Page, reference: Pixels, threshold = 96) {
  return page.evaluate(
    async ({ png, threshold }) => {
      const img = new Image();
      img.src = png;
      await img.decode();
      const src = document.querySelector('#bench canvas.jc-canvas') as HTMLCanvasElement;
      const draw = (source: CanvasImageSource, w: number, h: number) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d') as CanvasRenderingContext2D;
        ctx.drawImage(source, 0, 0);
        return ctx.getImageData(0, 0, w, h).data;
      };
      const a = draw(img, img.width, img.height);
      const b = draw(src, src.width, src.height);
      if (img.width !== src.width || img.height !== src.height)
        return { sameSize: false, differing: 1, inkRatio: 0, meanDiff: 255 };
      let differing = 0;
      let inkA = 0;
      let inkB = 0;
      let sum = 0;
      let covered = 0;
      for (let i = 0; i < a.length; i += 4) {
        const aa = a[i + 3] as number;
        const ba = b[i + 3] as number;
        if (aa > 0) inkA++;
        if (ba > 0) inkB++;
        if (aa === 0 && ba === 0) continue;
        covered++;
        // Compare premultiplied colours: edges differ in coverage, not in hue.
        let max = 0;
        for (let k = 0; k < 3; k++) {
          const d = Math.abs(((a[i + k] as number) * aa) / 255 - ((b[i + k] as number) * ba) / 255);
          if (d > max) max = d;
        }
        max = Math.max(max, Math.abs(aa - ba));
        sum += max;
        if (max > threshold) differing++;
      }
      return {
        sameSize: true,
        differing: differing / Math.max(1, covered),
        inkRatio: inkB / Math.max(1, inkA),
        meanDiff: sum / Math.max(1, covered),
      };
    },
    { png: reference.png, threshold },
  );
}

const root = (page: Page) => page.locator('#bench .jc-root').first();

/**
 * Waits for the renderer decision after `renderer="webgl"`. Browsers without a usable
 * WebGL2 context (Firefox in the Linux container creates one only intermittently, with a
 * software rasteriser) must fall back to canvas; then the output is checked against the
 * canvas reference instead and the run is annotated. Returns true when WebGL is drawing.
 */
async function webglOrFallback(page: Page): Promise<boolean> {
  await expect(root(page)).toHaveAttribute('data-jc-renderer', /^(webgl|canvas)$/);
  const used = await root(page).getAttribute('data-jc-renderer');
  if (used === 'webgl') {
    await expect(root(page)).toHaveAttribute('data-jc-renderer-reason', 'requested');
    return true;
  }
  await expect(root(page)).toHaveAttribute('data-jc-renderer-reason', /^fallback:/);
  test.info().annotations.push({ type: 'renderer', description: 'no WebGL2: canvas fallback' });
  return false;
}

/**
 * Measured in Chromium (SwiftShader WebGL2 vs Skia Canvas 2D): pixels differing by more
 * than 96/255 ≤ 0.11 % (line 0.07 %, scatter 0.11 %, area and bars ~0 %), mean difference
 * of covered pixels ≤ 17/255 (thin 2 px lines, where nearly every pixel is an edge), ink
 * 0.93–1.0 of canvas. Antialiasing differs along edges (MSAA vs analytic coverage).
 */
function expectMatch(diff: Awaited<ReturnType<typeof compare>>) {
  test.info().annotations.push({ type: 'pixels', description: JSON.stringify(diff) });
  expect(diff.sameSize).toBe(true);
  expect(diff.differing).toBeLessThan(0.01);
  expect(diff.meanDiff).toBeLessThan(24);
  expect(diff.inkRatio).toBeGreaterThan(0.85);
  expect(diff.inkRatio).toBeLessThan(1.15);
}

test.describe('WebGL renderer', () => {
  for (const [chart, points] of [
    ['line', 1000],
    ['area', 1000],
    ['bar', 200],
    ['scatter', 3000],
  ] as const) {
    test(`${chart}: pixels match the canvas renderer`, async ({ page }) => {
      await openChart(page, chart, points, 'canvas');
      await expect(root(page)).toHaveAttribute('data-jc-renderer', 'canvas');
      const reference = await readCanvas(page);

      await openChart(page, chart, points, 'webgl');
      const webgl = await webglOrFallback(page);
      await readCanvas(page);
      // The PNG round trip of the reference shifts edge pixels by a few levels in Firefox
      // (premultiplied alpha), so even the identical canvas fallback is compared at 96/255.
      const diff = await compare(page, reference);
      if (webgl) expectMatch(diff);
      else expect(diff.differing).toBeLessThan(0.001);
    });
  }

  test.describe('on a HiDPI screen', () => {
    test.use({ deviceScaleFactor: 2 });
    test('line: the drawing buffer follows the pixel ratio and matches canvas', async ({
      page,
    }) => {
      await openChart(page, 'line', 1000, 'canvas');
      const reference = await readCanvas(page);
      await openChart(page, 'line', 1000, 'webgl');
      const webgl = await webglOrFallback(page);
      const mine = await readCanvas(page);
      const css = await page.locator('#bench canvas.jc-canvas').evaluate((c) => c.clientWidth);
      expect(mine.width).toBe(css * 2);
      // The PNG round trip of the reference shifts edge pixels by a few levels in Firefox
      // (premultiplied alpha), so even the identical canvas fallback is compared at 96/255.
      const diff = await compare(page, reference);
      if (webgl) expectMatch(diff);
      else expect(diff.differing).toBeLessThan(0.001);
    });
  });

  test('falls back to canvas with complete output when WebGL is disabled', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
        return (original as (...a: unknown[]) => RenderingContext | null).call(this, type, ...rest);
      } as typeof original;
    });
    await openChart(page, 'scatter', 3000, 'canvas');
    const reference = await readCanvas(page);
    await openChart(page, 'scatter', 3000, 'webgl');
    await expect(root(page)).toHaveAttribute('data-jc-renderer', 'canvas');
    await expect(root(page)).toHaveAttribute('data-jc-renderer-reason', 'fallback:unsupported');
    await readCanvas(page);
    const diff = await compare(page, reference, 0);
    expect(diff.differing).toBe(0);
  });

  test('switches to canvas when the WebGL context is lost', async ({ page }) => {
    await openChart(page, 'line', 1000, 'webgl');
    test.skip(!(await webglOrFallback(page)), 'No WebGL2 context in this browser to lose.');
    await readCanvas(page);
    await page.evaluate(() => {
      const c = document.querySelector('#bench canvas.jc-canvas') as HTMLCanvasElement;
      c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    });
    await expect(root(page)).toHaveAttribute('data-jc-renderer-reason', 'fallback:context-lost');
    await expect(root(page)).toHaveAttribute('data-jc-renderer', 'canvas');
    const after = await readCanvas(page);
    expect(after.ink).toBeGreaterThan(1000);
  });

  test('auto picks WebGL for large scenes only on a hardware GPU', async ({ page }) => {
    await openChart(page, 'scatter', 100_000, 'auto');
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    });
    const software = !gpu || /swiftshader|llvmpipe|software/i.test(gpu);
    test.info().annotations.push({ type: 'gpu', description: gpu });
    // Software WebGL (SwiftShader in the Playwright container) keeps canvas.
    await expect(root(page)).toHaveAttribute('data-jc-renderer', software ? 'canvas' : 'webgl');
    await expect(root(page)).toHaveAttribute(
      'data-jc-renderer-reason',
      software ? 'auto:no-gpu' : 'auto',
    );
    await readCanvas(page);
  });
});
