import { CircleCheck, Info, Link2, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../i18n';
import { cn } from '../lib/cn';
import { Link, useLocation } from '../lib/router';

const TONES = {
  info: { icon: Info, box: 'border-info/25 bg-info/[0.06]', mark: 'text-info' },
  warning: {
    icon: TriangleAlert,
    box: 'border-warning/30 bg-warning/[0.07]',
    mark: 'text-warning',
  },
  success: { icon: CircleCheck, box: 'border-success/25 bg-success/[0.06]', mark: 'text-success' },
} as const;

/** A note in the flow of the page: icon + optional title + text (StudentHub `Alert`). */
export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'success';
  title?: ReactNode;
  children: ReactNode;
}) {
  const { icon: Icon, box, mark } = TONES[tone];
  return (
    <aside
      className={cn('my-5 flex gap-3 rounded-xl border px-4 py-3 text-[0.875rem] leading-6', box)}
    >
      <Icon className={cn('mt-[3px] size-4.5 shrink-0', mark)} aria-hidden />
      <div className="min-w-0 flex-1 [&_p]:mb-2">
        {title ? <div className="mb-0.5 font-semibold text-foreground">{title}</div> : null}
        <div className="text-foreground/85 [&>:last-child]:mb-0">{children}</div>
      </div>
    </aside>
  );
}

/** Inline keyboard key. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

/** Section with a stable anchor, a self-link and an optional lead. */
export function Section({
  id,
  title,
  children,
  lead,
}: {
  id: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  const t = useT();
  const { path } = useLocation();
  return (
    <section className="doc-section" aria-labelledby={`${id}-heading`}>
      <h2 id={id} className="group/h">
        <span id={`${id}-heading`}>{title}</span>
        <Link
          to={path}
          section={id}
          className="flex size-7 items-center justify-center rounded-lg text-muted-foreground opacity-0 group-hover/h:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
          aria-label={t.a11y.sectionLink(title)}
        >
          <Link2 className="size-4" aria-hidden />
        </Link>
      </h2>
      {lead ? <p className="section-lead">{lead}</p> : null}
      {children}
    </section>
  );
}
