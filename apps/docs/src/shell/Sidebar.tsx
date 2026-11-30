import { ChartLine, ChevronRight, GitBranch, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLang, useT } from '../i18n';
import { cn } from '../lib/cn';
import { Link, useLocation } from '../lib/router';
import { REPO_URL } from '../lib/repo';
import { VERSION } from '../lib/version';
import { navigation, type NavItem } from '../nav';
import { Button } from '../ui/button';
import { useOpenSearch } from './Search';

/** Logo mark + name + version, used in the sidebar and the mobile top bar. */
export function Brand({ compact = false }: { compact?: boolean }) {
  const t = useT();
  return (
    <Link
      to="/"
      className="-ml-1 flex min-w-0 shrink-0 items-center gap-2.5 rounded-lg px-1 py-1 outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring/20"
      title={t.a11y.home}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <ChartLine className="size-[18px]" strokeWidth={2.5} aria-hidden />
      </span>
      <span className="truncate text-[0.9375rem] leading-none font-bold tracking-[-0.01em]">
        Jafari Charts
      </span>
      {compact ? null : (
        <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[0.6875rem] leading-none font-medium text-muted-foreground">
          {VERSION}
        </span>
      )}
    </Link>
  );
}

const ITEM =
  'flex min-h-9 items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary-ink';

/** One entry; a section with sub-pages opens while one of them (or itself) is current. */
function NavEntry({
  item,
  path,
  onNavigate,
}: {
  item: NavItem;
  path: string;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useT();
  const listId = useId();
  const Icon = item.icon;
  const inside = item.to === path || (item.children?.some((c) => c.to === path) ?? false);
  const [open, setOpen] = useState(inside);
  // Arriving in the section opens it (state adjusted during render, not in an effect).
  const [wasInside, setWasInside] = useState(inside);
  if (wasInside !== inside) {
    setWasInside(inside);
    if (inside) setOpen(true);
  }
  if (!item.children?.length) {
    return (
      <li>
        <Link to={item.to} onClick={onNavigate} className={ITEM}>
          <Icon className="size-[1.125rem] shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{item.label}</span>
        </Link>
      </li>
    );
  }
  return (
    <li>
      <div className="flex items-center gap-1">
        <Link to={item.to} onClick={onNavigate} className={cn(ITEM, 'min-w-0 flex-1')}>
          <Icon className="size-[1.125rem] shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{item.label}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={listId}
          aria-label={t.a11y.toggleSection(item.label)}
          className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <ChevronRight
            className={cn(
              'size-4 transition-transform duration-(--motion-control)',
              open && 'rotate-90',
            )}
            aria-hidden
          />
        </button>
      </div>
      {open ? (
        // StudentHub's section children: indented under a hairline.
        <ul
          id={listId}
          className="m-0 mt-0.5 ml-5 flex list-none flex-col gap-0.5 border-l border-border p-0 pl-3"
        >
          {item.children.map((child) => {
            const ChildIcon = child.icon;
            return (
              <li key={child.to}>
                <Link to={child.to} onClick={onNavigate} className={cn(ITEM, 'min-h-8 gap-2.5')}>
                  <ChildIcon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 truncate">{child.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
}

/**
 * The site's sidebar in StudentHub's AppShell layout: the brand row with the search button
 * (the search itself opens in a dialog) and grouped links with icons (language and theme
 * live in the site header). Rendered twice: desktop column and mobile drawer.
 */
export function Sidebar({
  onNavigate,
  headerAction,
}: {
  onNavigate?: () => void;
  /** Replaces the repository button at the end of the brand row (the drawer's close button). */
  headerAction?: ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const { path } = useLocation();
  const openSearch = useOpenSearch();
  const navRef = useRef<HTMLElement>(null);
  const groups = useMemo(() => navigation(t, lang), [t, lang]);

  // Keep the current page's entry in view inside the scrolling column.
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [path]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-sidebar-border px-5">
        <Brand />
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="md"
            icon
            onClick={() => {
              // In the drawer: close it, the search dialog takes over.
              onNavigate?.();
              openSearch();
            }}
            aria-label={t.search.open}
            aria-keyshortcuts="/ Control+K Meta+K"
            title={`${t.search.open} (/)`}
          >
            <Search aria-hidden />
          </Button>
          {headerAction ??
            (REPO_URL ? (
              <Button asChild variant="ghost" size="md" icon>
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer" title="GitHub">
                  <GitBranch aria-hidden />
                  <span className="sr-only">GitHub</span>
                </a>
              </Button>
            ) : null)}
        </div>
      </div>
      <nav
        ref={navRef}
        aria-label={t.a11y.docsNav}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6"
      >
        {groups.map((g) => (
          <div key={g.title} className="flex flex-col gap-0.5">
            <p className="m-0 px-3 pt-4 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {g.title}
            </p>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {g.items.map((item) => (
                <NavEntry key={item.to} item={item} path={path} onNavigate={onNavigate} />
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
