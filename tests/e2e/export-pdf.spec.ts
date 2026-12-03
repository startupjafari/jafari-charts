import { expect, test } from '@playwright/test';
import { openScene } from './helpers';

/** Reads a PDF in the page: its text (latin1) with every content stream inflated. */
const READ_PDF = `
window.__readPdf = async (bytes) => {
  const latin1 = (b) => Array.from(b, (c) => String.fromCharCode(c)).join('');
  const pdf = latin1(bytes);
  const streams = [];
  const re = /<<([^<>]*)\\/Length (\\d+) >>\\nstream\\n/g;
  for (let m = re.exec(pdf); m; m = re.exec(pdf)) {
    const from = m.index + m[0].length;
    const raw = bytes.slice(from, from + Number(m[2]));
    const dict = m[1];
    if (dict.includes('/Image')) {
      streams.push({ dict, text: '' });
      continue;
    }
    let data = raw;
    if (dict.includes('/FlateDecode')) {
      const ds = new DecompressionStream('deflate');
      const w = ds.writable.getWriter();
      w.write(raw);
      w.close();
      data = new Uint8Array(await new Response(ds.readable).arrayBuffer());
    }
    streams.push({ dict, text: latin1(data) });
  }
  // Every cross-reference offset must point at its object.
  const start = Number(/startxref\\n(\\d+)\\n%%EOF\\n$/.exec(pdf)[1]);
  const rows = pdf.slice(start).split('\\n').slice(3);
  const count = Number(/xref\\n0 (\\d+)/.exec(pdf.slice(start))[1]);
  let xrefOk = true;
  for (let i = 1; i < count; i++) {
    const offset = Number(rows[i - 1].slice(0, 10));
    if (!pdf.slice(offset).startsWith(i + ' 0 obj')) xrefOk = false;
  }
  return { head: pdf.slice(0, 8), tail: pdf.slice(-6), size: bytes.length, pdf, streams, xrefOk };
};
`;

interface ReadPdf {
  head: string;
  tail: string;
  size: number;
  pdf: string;
  streams: { dict: string; text: string }[];
  xrefOk: boolean;
}

declare global {
  interface Window {
    __readPdf?: (bytes: Uint8Array) => Promise<ReadPdf>;
  }
}

test.describe('PDF and JSON export', () => {
  test.beforeEach(async ({ page }) => {
    await openScene(page, 'export');
    await page.waitForFunction(() => Boolean(window.__export));
    await page.addScriptTag({ content: READ_PDF });
  });

  test('vector PDF: paths and Helvetica text, a titled landscape A4 page', async ({ page }) => {
    const pdf = await page.evaluate(async () => {
      const el = document.querySelector('[data-testid="svg-chart"] .jc-root') as Element;
      const bytes = await window.__export!.chartToPdf(el, { title: 'Growth 2025', page: 'a4' });
      return window.__readPdf!(bytes);
    });
    expect(pdf.head).toBe('%PDF-1.4');
    expect(pdf.tail).toBe('%%EOF\n');
    expect(pdf.xrefOk).toBe(true);
    expect(pdf.pdf).toContain('/MediaBox [0 0 841.89 595.28]'); // wide chart → landscape
    expect(pdf.pdf).toContain('/BaseFont /Helvetica');
    expect(pdf.pdf).toMatch(/\/Title <FEFF/);
    const content = pdf.streams.map((s) => s.text).join('\n');
    expect(content).toContain('(Growth 2025) Tj');
    expect(content).toContain('(Students) Tj'); // the legend, as text
    expect(content).toMatch(/ c\n/); // curves of the line series
    expect(content).toMatch(/\nS\n/); // stroked paths
    // Vector: no image for an SVG chart with Latin text only.
    expect(pdf.pdf).not.toContain('/Subtype /Image');
  });

  test('text the standard fonts lack is embedded as images; canvas layers too', async ({
    page,
  }) => {
    await page.waitForFunction(() =>
      document.querySelector('[data-testid="canvas-chart"] canvas.jc-canvas'),
    );
    await page.waitForTimeout(300); // lazy canvas renderer
    const pdf = await page.evaluate(async () => {
      const el = document.querySelector('[data-testid="canvas-chart"] .jc-root') as Element;
      const bytes = await window.__export!.chartToPdf(el, { title: 'Студенты', page: 'fit' });
      return window.__readPdf!(bytes);
    });
    expect(pdf.xrefOk).toBe(true);
    const images = pdf.streams.filter((s) => s.dict.includes('/Subtype /Image'));
    // The Cyrillic title and the canvas bitmap (with its soft masks).
    expect(images.filter((s) => s.dict.includes('/DeviceRGB')).length).toBeGreaterThanOrEqual(2);
    const content = pdf.streams.map((s) => s.text).join('\n');
    expect(content).toMatch(/\/Im\d+ Do/);
    expect(content).not.toContain('????'); // nothing printed as "?"
  });

  test('raster PDF embeds one image at the requested scale', async ({ page }) => {
    const result = await page.evaluate(async () => {
      const el = document.querySelector('[data-testid="svg-chart"] .jc-root') as Element;
      const { width } = window.__export!.chartToSvg(el);
      const bytes = await window.__export!.chartToPdf(el, { mode: 'raster', scale: 2 });
      return { width, pdf: await window.__readPdf!(bytes) };
    });
    expect(result.pdf.xrefOk).toBe(true);
    const image = result.pdf.streams.find((s) => s.dict.includes('/DeviceRGB'));
    expect(image?.dict).toContain(`/Width ${Math.round(result.width * 2)}`);
    // No title: the page draws the image only, no text.
    expect(result.pdf.streams.map((s) => s.text).join('\n')).not.toContain(' Tj');
  });

  test('JSON export carries the data and the legend series', async ({ page }) => {
    const doc = await page.evaluate(async () => {
      const el = document.querySelector('[data-testid="svg-chart"] .jc-root') as Element;
      const blob = await window.__export!.exportChart(el, {
        format: 'json',
        data: [
          { date: new Date(Date.UTC(2025, 0, 1)), students: 12, teachers: 3 },
          { date: new Date(Date.UTC(2025, 0, 2)), students: 15, teachers: Number.NaN },
        ],
        download: false,
      });
      return { type: blob.type, json: JSON.parse(await blob.text()) };
    });
    expect(doc.type).toBe('application/json;charset=utf-8');
    expect(doc.json.format).toBe('jafari-charts');
    expect(doc.json.series.map((s: { label: string }) => s.label)).toEqual([
      'Students',
      'Teachers',
    ]);
    expect(doc.json.series[0].color).toMatch(/^(rgb|color|oklch|#)/);
    expect(doc.json.columns).toEqual([
      { key: 'date', type: 'date' },
      { key: 'students', type: 'number' },
      { key: 'teachers', type: 'number' },
    ]);
    expect(doc.json.data[1]).toEqual({
      date: '2025-01-02T00:00:00.000Z',
      students: 15,
      teachers: null,
    });
  });

  test('exportChart downloads PDF and JSON files', async ({ page }) => {
    for (const format of ['pdf', 'json'] as const) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.evaluate((f) => {
          const el = document.querySelector('[data-testid="svg-chart"] .jc-root') as Element;
          return window
            .__export!.exportChart(el, { format: f, filename: 'growth', data: [{ a: 1 }] })
            .then(() => undefined);
        }, format),
      ]);
      expect(download.suggestedFilename()).toBe(`growth.${format}`);
    }
  });
});
