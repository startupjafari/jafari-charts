import { ChartProvider } from '@startupjafari/charts';
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { useT } from './i18n';
import { cn } from './lib/cn';
import { href, useLocation } from './lib/router';
import { useFollowOsTheme } from './lib/theme';
import { resolveRoute } from './routes';
import { PrevNext, SiteFooter } from './shell/Chrome';
import { SiteHeader } from './shell/Header';
import { SITE_COLUMN } from './shell/layout';
import { OnThisPage } from './shell/OnThisPage';
import { SearchProvider } from './shell/Search';
import { Sidebar } from './shell/Sidebar';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { HeaderSlotsContext, type HeaderSlots } from './ui/page-header';

const CONTENT_ID = 'doc-content';

/**
 * Widths of the page content, padding included, always centred: wide pages fill the site
 * column; reading pages keep a comfortable measure. On wide screens the “On this page”
 * rail sits beside the text (and beside a wide page that asks for it).
 */
const WIDTH = {
  prose: 'mx-auto w-full max-w-[868px]',
  proseWithRail: 'mx-auto w-full max-w-[868px] xl:max-w-[1116px]',
  wide: SITE_COLUMN,
} as const;

/**
 * StudentHub's AppShell: the sidebar on the left (brand, search, navigation), the content
 * column on a muted ground under the site header — one strip of the same height on every
 * page with the page title, its controls, and the language and theme on the right. On
 * phones the header's menu button opens the sidebar as a drawer.
 */
export function App() {
  useFollowOsTheme();
  const location = useLocation();
  const { lang } = location;
  const t = useT();
  const route = resolveRoute(location.path, t, lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPath, setLastPath] = useState(location.path);
  const [sections, setSections] = useState(0);
  const [headerTitle, setHeaderTitle] = useState<HTMLElement | null>(null);
  const onHeadings = useCallback((count: number) => setSections(count), []);
  const showToc = route.rail ?? (!route.wide && !route.bleed);
  const hasRail = showToc && sections >= 2;
  const width =
    route.bleed || route.wide ? WIDTH.wide : hasRail ? WIDTH.proseWithRail : WIDTH.prose;
  const slots = useMemo<HeaderSlots>(() => ({ title: headerTitle }), [headerTitle]);

  // Close the mobile menu after navigating (adjusting state during render, not in an effect).
  if (lastPath !== location.path) {
    setLastPath(location.path);
    if (menuOpen) setMenuOpen(false);
  }

  useEffect(() => {
    document.title = route.title ? `${route.title} · Jafari Charts` : 'Jafari Charts';
  }, [route.title]);

  useEffect(() => {
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
  }, [t]);

  const skip = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const main = document.getElementById('main');
    main?.focus();
    main?.scrollIntoView();
  };

  return (
    // Every chart on the site follows the site theme (`.dark` on <html>) and language.
    <ChartProvider theme="auto" locale={lang}>
      <SearchProvider>
        <a
          className="fixed top-2 left-3 z-[300] -translate-y-20 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg focus:translate-y-0"
          href={href(location.path, 'main', lang)}
          onClick={skip}
        >
          {t.a11y.skipToContent}
        </a>
        <div className="min-h-dvh bg-muted/30 lg:flex">
          <aside
            aria-label={t.a11y.sidebar}
            className="sticky top-0 z-30 hidden h-dvh w-72 shrink-0 border-r border-sidebar-border bg-sidebar lg:block"
          >
            <Sidebar />
          </aside>
          <HeaderSlotsContext.Provider value={slots}>
            <div className="flex min-w-0 flex-1 flex-col">
              <SiteHeader
                menuOpen={menuOpen}
                onMenuOpenChange={setMenuOpen}
                titleRef={setHeaderTitle}
              />
              <main
                id="main"
                tabIndex={-1}
                className="flex min-w-0 flex-1 flex-col outline-none"
                data-toc-rail={hasRail ? '' : undefined}
              >
                <div
                  className={cn(
                    'flex flex-1 gap-10',
                    route.bleed ? 'w-full' : cn('px-4 py-8 md:px-6 lg:py-10', width),
                  )}
                >
                  <div id={CONTENT_ID} className="doc-content min-w-0 flex-1">
                    <ErrorBoundary resetKey={`${lang}${location.path}`} label={t.errors.page}>
                      {route.element}
                    </ErrorBoundary>
                    <div className={route.bleed ? cn(SITE_COLUMN, 'px-4 pb-10 md:px-6') : ''}>
                      <PrevNext path={location.path} />
                    </div>
                  </div>
                  {showToc ? (
                    <div className={cn('hidden w-52 shrink-0 xl:block', !hasRail && 'xl:hidden')}>
                      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-8">
                        <OnThisPage contentId={CONTENT_ID} onHeadings={onHeadings} />
                      </div>
                    </div>
                  ) : null}
                </div>
              </main>
              <SiteFooter />
            </div>
          </HeaderSlotsContext.Provider>
        </div>
      </SearchProvider>
    </ChartProvider>
  );
}
