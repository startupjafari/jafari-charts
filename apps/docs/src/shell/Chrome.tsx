import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLang, useT } from '../i18n';
import { Link } from '../lib/router';
import { VERSION } from '../lib/version';
import { pageOrder } from '../nav';
import { Button } from '../ui/button';

/** Previous / next page, in sidebar order: two equal halves of one row. */
export function PrevNext({ path }: { path: string }) {
  const t = useT();
  const lang = useLang();
  const order = pageOrder(t, lang);
  const i = order.findIndex((p) => p.to === path);
  if (i < 0) return null;
  const prev = order[i - 1];
  const next = order[i + 1];
  return (
    <nav
      className="mt-12 grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-2"
      aria-label={t.a11y.prevNext}
    >
      {prev ? (
        <Button asChild variant="outline" size="xl" className="min-w-0 justify-start bg-card">
          <Link to={prev.to}>
            <ArrowLeft aria-hidden />
            <span className="min-w-0 truncate">
              <span className="font-normal text-muted-foreground">{t.pager.previous}: </span>
              {prev.label}
            </span>
          </Link>
        </Button>
      ) : (
        <span className="max-sm:hidden" />
      )}
      {next ? (
        <Button asChild variant="outline" size="xl" className="min-w-0 justify-end bg-card">
          <Link to={next.to}>
            <span className="min-w-0 truncate">
              <span className="font-normal text-muted-foreground">{t.pager.next}: </span>
              {next.label}
            </span>
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      ) : null}
    </nav>
  );
}

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="border-t border-border bg-sidebar">
      <div className="flex flex-col items-center gap-1 px-4 py-6 text-center text-[0.8125rem] text-muted-foreground md:px-6">
        <p className="m-0">
          <span className="font-semibold text-foreground">Jafari Charts {VERSION}</span> ·{' '}
          {t.meta.tagline}
        </p>
        <p className="m-0">{t.footer.rendered}</p>
      </div>
    </footer>
  );
}
