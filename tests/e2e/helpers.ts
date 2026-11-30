import type { Page } from '@playwright/test';

/**
 * Opens a playground scene of the site (`#/playground/<scene>`) with animations off and
 * collects console errors. `params` are extra query parameters (`&theme=dark`);
 * `&lang=ru` becomes the page's language prefix (`#/ru/playground/…`).
 */
export async function openScene(page: Page, scene: string, params = '') {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  const query = new URLSearchParams(`animation=off${params}`);
  const lang = query.get('lang');
  query.delete('lang');
  const prefix = lang && lang !== 'en' ? `/${lang}` : '';
  await page.goto(`/?${query.toString()}#${prefix}/playground/${scene}`);
  await page.locator('.jc-root').first().waitFor();
  return errors;
}

/**
 * Bounding box of a card's chart surface, scrolled fully into view first: pointer gestures
 * use viewport coordinates, and a card below the fold would receive none of them.
 */
export async function surfaceBox(page: Page, testId: string) {
  const surface = page.getByTestId(testId).locator('svg.jc-surface').last();
  await surface.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await surface.boundingBox();
  if (!box) throw new Error(`No surface in ${testId}`);
  return box;
}
