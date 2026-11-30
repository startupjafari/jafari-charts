import * as Dialog from '@radix-ui/react-dialog';
import { CornerDownLeft, Search, X } from 'lucide-react';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useLang, useT } from '../i18n';
import { Link } from '../lib/router';
import { navigation, type NavGroup, type NavItem } from '../nav';
import { Kbd } from '../ui/kbd';

function normalise(s: string): string {
  return s.toLocaleLowerCase().replace(/ё/g, 'е');
}

interface Hit {
  item: NavItem;
  /** The section a sub-page belongs to, shown before its name. */
  parent: NavItem | null;
}

interface HitGroup {
  title: string;
  hits: Hit[];
}

/**
 * Pages matching the query, in sidebar order and grouped like the sidebar (every page
 * for an empty query). A page matches by its name, keywords, section or group title.
 */
function searchPages(groups: NavGroup[], query: string): HitGroup[] {
  const q = normalise(query.trim());
  return groups
    .map((g) => {
      const inGroup = q !== '' && normalise(g.title).includes(q);
      const hits = g.items.flatMap((item) => {
        const own = normalise(`${item.label} ${item.keywords ?? ''}`).includes(q);
        const children = (item.children ?? [])
          .filter((c) => own || inGroup || normalise(`${c.label} ${c.keywords ?? ''}`).includes(q))
          .map((c) => ({ item: c, parent: item }));
        return own || inGroup ? [{ item, parent: null }, ...children] : children;
      });
      return { title: g.title, hits };
    })
    .filter((g) => g.hits.length > 0);
}

/** True while the visitor is typing, so “/” goes into the field instead. */
function isTyping(el: Element | null): boolean {
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
  );
}

const SearchContext = createContext<() => void>(() => {});

/** Opens the page search (the sidebar's search button). */
export function useOpenSearch(): () => void {
  return useContext(SearchContext);
}

/**
 * The site search: a dialog over the page with a field and the matching pages, opened by
 * the sidebar's search button, “/” or Ctrl/⌘+K. ↑/↓ move through the results, Enter
 * opens the highlighted page.
 */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k';
      const slash =
        e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(document.activeElement);
      if (!combo && !slash) return;
      e.preventDefault();
      setOpen((was) => (combo ? !was : true));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <SearchContext.Provider value={() => setOpen(true)}>
      {children}
      <SearchDialog open={open} onOpenChange={setOpen} />
    </SearchContext.Provider>
  );
}

function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const lang = useLang();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const groups = useMemo(() => searchPages(navigation(t, lang), query), [t, lang, query]);
  const hits = groups.flatMap((g) => g.hits);
  const optionId = (i: number) => `${listId}-${i}`;
  const current = Math.min(active, Math.max(hits.length - 1, 0));

  // A new query starts from the first result (state adjusted during render).
  const [lastQuery, setLastQuery] = useState(query);
  if (lastQuery !== query) {
    setLastQuery(query);
    setActive(0);
  }

  useEffect(() => {
    if (open) document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' });
    // optionId only depends on listId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current]);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setQuery('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hits.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + hits.length) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById(optionId(current))?.click();
    }
  };

  let index = -1;
  return (
    <Dialog.Root open={open} onOpenChange={close}>
      <Dialog.Portal>
        <Dialog.Overlay className="search-overlay fixed inset-0 z-[200] bg-overlay/40 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            input.current?.focus();
          }}
          className="search-panel fixed top-[max(1rem,10vh)] left-1/2 z-[200] flex max-h-[min(36rem,calc(100dvh-2rem))] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-sidebar text-foreground shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">{t.search.title}</Dialog.Title>
          <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border pr-3 pl-4">
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={hits.length ? optionId(current) : undefined}
              aria-label={t.search.label}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t.search.placeholder}
              className="h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] text-foreground outline-none placeholder:text-muted-foreground/70"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  input.current?.focus();
                }}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
                aria-label={t.search.clear}
                title={t.search.clear}
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
            <Dialog.Close
              className="flex h-7 shrink-0 cursor-pointer items-center rounded-md px-1.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
              aria-label={t.search.close}
            >
              <Kbd className="max-sm:hidden">Esc</Kbd>
              <span className="sm:hidden">{t.search.cancel}</span>
            </Dialog.Close>
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label={t.search.label}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
          >
            {groups.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <Search className="size-6 text-muted-foreground" aria-hidden />
                <p className="m-0 text-sm text-muted-foreground">{t.search.empty(query)}</p>
              </div>
            ) : (
              groups.map((g, gi) => (
                <div key={g.title} role="group" aria-labelledby={`${listId}-g${gi}`}>
                  <p
                    id={`${listId}-g${gi}`}
                    className="m-0 px-3 pt-3 pb-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                  >
                    {g.title}
                  </p>
                  {g.hits.map(({ item, parent }) => {
                    index += 1;
                    const i = index;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        id={optionId(i)}
                        role="option"
                        aria-selected={i === current}
                        tabIndex={-1}
                        onClick={() => close(false)}
                        onMouseMove={() => i !== current && setActive(i)}
                        className="group flex min-h-11 items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-medium text-foreground outline-none aria-selected:bg-primary/10 aria-selected:text-primary-ink"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground group-aria-selected:border-primary/30 group-aria-selected:text-primary-ink">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {parent ? (
                            <span className="font-normal text-muted-foreground">
                              {parent.label} /{' '}
                            </span>
                          ) : null}
                          {item.label}
                        </span>
                        <CornerDownLeft
                          className="size-4 shrink-0 opacity-0 group-aria-selected:opacity-100"
                          aria-hidden
                        />
                      </Link>
                    );
                  })}
                </div>
              ))
            )}
          </div>
          <div className="flex h-10 shrink-0 items-center gap-4 border-t border-border px-4 text-xs text-muted-foreground max-sm:hidden">
            <span className="flex items-center gap-1.5">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              {t.search.hintMove}
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>↵</Kbd>
              {t.search.hintOpen}
            </span>
            <span className="flex items-center gap-1.5">
              <Kbd>Esc</Kbd>
              {t.search.hintClose}
            </span>
            <span className="ml-auto">{t.search.results(hits.length)}</span>
          </div>
          <p className="sr-only" aria-live="polite">
            {query ? (hits.length ? t.search.results(hits.length) : t.search.empty(query)) : ''}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
