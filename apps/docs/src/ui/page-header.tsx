import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../i18n';
import { useBreadcrumb } from '../shell/breadcrumbs';

/**
 * The site header's slot for the page title (see `shell/Header.tsx`). Pages fill it with
 * `PageHeader`.
 */
export interface HeaderSlots {
  title: HTMLElement | null;
}

export const HeaderSlotsContext = createContext<HeaderSlots>({ title: null });

/**
 * StudentHub's PageHeader in the site header: an accent bar, the title and one line of
 * context (the page's section), always the same height. The lead opens the page content
 * under the header; the page's own controls (`actions`) follow it as one toolbar card.
 */
export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
  titleId,
  titleAs = 'h1',
}: {
  /** The context line under the title; the page's sidebar section by default. */
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
  /** Id of the title (focus target after navigation). */
  titleId?: string;
  /** `p` on a page whose `<h1>` is elsewhere (the home page hero). */
  titleAs?: 'h1' | 'p';
}) {
  const t = useT();
  const slots = useContext(HeaderSlotsContext);
  const crumb = useBreadcrumb();
  const context = eyebrow ?? crumb.group;
  const Title = titleAs;
  const heading = (
    <div className="flex min-w-0 items-center gap-3">
      <span className="h-8 w-1 shrink-0 rounded-full bg-primary" aria-hidden />
      <div className="min-w-0">
        <Title
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className="m-0 truncate text-lg leading-tight font-bold tracking-[-0.015em] focus:outline-none"
        >
          {title}
        </Title>
        {context ? (
          <p className="m-0 truncate text-xs leading-snug text-muted-foreground">{context}</p>
        ) : null}
      </div>
    </div>
  );
  return (
    <>
      {slots.title ? createPortal(heading, slots.title) : null}
      {lead ? <p className="page-lead">{lead}</p> : null}
      {actions ? (
        <div
          role="group"
          aria-label={t.header.options}
          className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-card px-4 py-3 ring-1 ring-foreground/10"
        >
          {actions}
        </div>
      ) : null}
    </>
  );
}
