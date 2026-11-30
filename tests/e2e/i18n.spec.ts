import { expect, test, type Locator, type Page } from '@playwright/test';
import { openScene } from './helpers';

/** Product names and formats that stay as they are in every language. */
const ALLOWED = new Set(['Jafari', 'Charts', 'SVG', 'Canvas']);

/**
 * Latin words on the scene page: everything in `<main>` (the header band, hints, cards
 * and the pager) outside the charts (`.jc-root`, demo data), key caps, code and
 * `lang`-tagged labels, plus every `aria-label` and `title` there and the document title.
 * The site's sidebar lists chart components by their code names and has its own suite.
 */
async function latinWordsInChrome(page: Page): Promise<string[]> {
  const words = await page.evaluate(() => {
    const main = document.querySelector('main')!;
    const skip = (el: Element) => el.closest('.jc-root, kbd, code, main [lang]') !== null;
    const texts: string[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || skip(parent) || parent.closest('script, style')) continue;
      texts.push(node.textContent ?? '');
    }
    for (const el of main.querySelectorAll('[aria-label], [title]')) {
      if (skip(el)) continue;
      texts.push(el.getAttribute('aria-label') ?? '', el.getAttribute('title') ?? '');
    }
    texts.push(document.title);
    return texts.join(' ').match(/[A-Za-z]{2,}/g) ?? [];
  });
  return [...new Set(words)].filter((w) => !ALLOWED.has(w));
}

/** The site language select (StudentHub's: flags and endonyms), by its label in any language. */
const languageSelect = (scope: Page | Locator) =>
  scope.getByRole('combobox', { name: /^(Language|Язык|Тіл)$/ });

/** Opens the language select and picks a language by its endonym. */
async function chooseLanguage(page: Page, scope: Page | Locator, endonym: string) {
  await languageSelect(scope).click();
  await page.getByRole('option', { name: endonym, exact: true }).click();
}

test.describe('scene languages (the site language)', () => {
  test('English by default, with no stored choice', async ({ page }) => {
    await openScene(page, 'gallery');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gallery');
    await expect(languageSelect(page)).toHaveText('English');
    // StudentHub order, each language in its own name with its flag.
    await languageSelect(page).click();
    await expect(page.getByRole('option')).toHaveText(['Русский', 'Қазақша', 'English']);
    // A flag in every option (the chosen one also has a check mark).
    await expect(page.getByRole('option').locator('[data-flag]')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('option')).toHaveCount(0);
  });

  for (const [lang, titles] of [
    ['ru', { gallery: 'Галерея', polar: 'Полярные диаграммы' }],
    ['kk', { gallery: 'Галерея', polar: 'Полярлық диаграмма' }],
  ] as const) {
    test(`${lang}: no English left on the gallery and polar scene pages`, async ({ page }) => {
      for (const scene of ['gallery', 'polar'] as const) {
        const errors = await openScene(page, scene, `&lang=${lang}`);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(titles[scene]);
        await expect(page).toHaveTitle(new RegExp(`^${titles[scene]} · `));
        expect(await latinWordsInChrome(page), `${lang} ${scene}`).toEqual([]);
        expect(errors).toEqual([]);
      }
    });
  }

  test('the switch translates in place and is remembered for unprefixed addresses', async ({
    page,
  }) => {
    await openScene(page, 'gallery');
    await chooseLanguage(page, page, 'Русский');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Галерея');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page).toHaveURL(/#\/ru\/playground\/gallery$/);
    // Card test ids stay English; titles are translated.
    await expect(page.getByTestId('Bar chart').getByRole('heading')).toHaveText(
      'Столбчатая диаграмма',
    );
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Галерея');
    await page.getByRole('link', { name: 'Тепловая карта' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Тепловая карта');
    await chooseLanguage(page, page, 'Қазақша');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Жылу картасы');
    // An address without a language prefix opens in the remembered language.
    await openScene(page, 'heatmap');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Жылу картасы');
    await expect(page).toHaveURL(/#\/kk\/playground\/heatmap$/);
  });

  test('chart numbers and dates follow the site language', async ({ page }) => {
    const donut = page.getByTestId('Donut chart');
    await openScene(page, 'polar', '&lang=kk');
    await expect(donut.locator('.jc-center-label')).toHaveText('Барлығы');
    await expect(donut.locator('.jc-center-value')).toHaveText('20 078');
    await openScene(page, 'polar', '&lang=ru');
    await expect(donut.locator('.jc-center-label')).toHaveText('Итого');
    // No locale of its own: switching the site language switches the charts.
    await chooseLanguage(page, page.getByRole('banner'), 'English');
    await expect(donut.locator('.jc-center-label')).toHaveText('Total');
    await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(0);
  });

  test('on phones the header keeps the switch', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await openScene(page, 'polar');
    // The language sits in the site header on every page (the flag alone on a phone).
    await chooseLanguage(page, page.getByRole('banner'), 'Қазақша');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Полярлық диаграмма');
    await page.getByRole('button', { name: 'Навигацияны ашу' }).click();
    const drawer = page.getByRole('dialog', { name: 'Құжаттама' });
    await expect(drawer.getByRole('link', { name: 'Полярлық диаграмма' })).toBeVisible();
    // The page behind the modal drawer is hidden from assistive tech until it closes.
    await page.getByRole('button', { name: 'Навигацияны жабу' }).click();
    await expect(page.getByRole('button', { name: 'Навигацияны ашу' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
