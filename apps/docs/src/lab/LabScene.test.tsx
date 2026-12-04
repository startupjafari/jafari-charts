import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { RouterProvider } from '../lib/router';
import { redirectLegacySceneUrl } from './legacy-url';

/** Opens the site at an address (`/?animation=off#/ru/playground/polar`). */
function open(url: string) {
  history.replaceState(null, '', url);
  redirectLegacySceneUrl();
  return render(
    <RouterProvider>
      <App />
    </RouterProvider>,
  );
}

/** How long a lazily loaded scene may take to appear (cold module graph in CI). */
const LAZY = 10_000;

/** The scene's title once its code has loaded (scenes are lazy chunks). */
async function title() {
  // The loading state shows the same title: wait for the scene itself. The first scene of
  // the file also compiles the site and the chunk, which takes seconds on a loaded runner.
  await screen.findByRole('switch', { name: /./ }, { timeout: LAZY });
  return screen.getByRole('heading', { level: 1 }).textContent;
}

// Radix Select scrolls the chosen option into view and captures the pointer: jsdom has
// neither API.
beforeAll(() => {
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
});

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('playground scenes inside the site', { timeout: 20_000 }, () => {
  it('opens a scene at #/playground/<scene> in the site shell', async () => {
    open('/?animation=off#/playground/gallery');
    expect(await title()).toBe('Gallery');
    expect(document.title).toBe('Gallery · Jafari Charts');
    // The sidebar opens the scenes section and marks the current scene.
    const nav = screen.getAllByRole('navigation', { name: 'Documentation' })[0]!;
    expect(within(nav).getByRole('link', { name: 'Gallery' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('rewrites a former playground address (?scene=…&lang=…) to the site route', async () => {
    open('/?scene=Polar&lang=ru&animation=off');
    expect(location.hash).toBe('#/ru/playground/polar');
    const params = new URLSearchParams(location.search);
    expect(params.has('scene')).toBe(false);
    expect(params.has('lang')).toBe(false);
    expect(params.get('animation')).toBe('off');
    expect(await title()).toBe('Полярные диаграммы');
  });

  it('keeps English card test ids in every language', async () => {
    open('/?animation=off#/ru/playground/polar');
    const card = await screen.findByTestId('Donut chart');
    expect(within(card).getByRole('heading').textContent).toBe('Кольцевая диаграмма');
    expect(screen.getByText('5 диаграмм')).toBeTruthy();
  });

  it('charts follow the site language: no locale of their own', async () => {
    // A former `?locale=` address no longer overrides the page language.
    open('/?animation=off&locale=en#/kk/playground/polar');
    const card = await screen.findByTestId('Donut chart');
    expect(card.querySelector('.jc-center-label')?.textContent).toBe('Барлығы');
    expect(within(screen.getByRole('main')).queryAllByRole('combobox')).toEqual([]);
  });

  it('turns entry animations off with a switch kept in the address', async () => {
    open('/#/playground/overview');
    const toggle = await screen.findByRole('switch', { name: 'Entry animations' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    act(() => fireEvent.click(toggle));
    // The charts remount (entry animations replay or stop); the switch stays.
    const remounted = await screen.findByRole('switch', { name: 'Entry animations' });
    expect(remounted.getAttribute('aria-checked')).toBe('false');
    expect(new URLSearchParams(location.search).get('animation')).toBe('off');
  });

  it('lists every scene on the overview, linking to its site route', async () => {
    open('/?animation=off#/playground/overview');
    expect(await title()).toBe('Scenes');
    const main = screen.getByRole('main');
    expect(
      within(main)
        .getByRole('link', { name: /Zoom & brush/ })
        .getAttribute('href'),
    ).toBe('#/playground/zoom');
  });
});
