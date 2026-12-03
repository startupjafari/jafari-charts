import type { ReactNode } from 'react';
import { CHARTS, CHART_TYPES } from '../docs/charts';
import type { ChartDoc, ChartGroup } from '../docs/types';
import { kkPlural, ruPlural, useLang, useT, useText, type L } from '../i18n';
import { Link } from '../lib/router';
import { PageHeader } from '../ui/page-header';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { Badge } from '../ui/badge';
import { BalancedGrid } from '../ui/balanced-grid';
import { ChartIcon } from '../nav';
import { ArrowRight } from 'lucide-react';

interface ChartsIndexText {
  lead: (count: number) => string;
  groupLeads: Record<ChartGroup, string>;
}

const TEXT: L<ChartsIndexText> = {
  en: {
    lead: (n) =>
      `${n} chart types, one engine. Every chart shares the same props for theming, locale, animation, states, accessibility and interaction — learn one and you know them all. DrillDown connects any of them into a drill-down.`,
    groupLeads: {
      Core: 'The charts most dashboards are made of.',
      Advanced: 'Distributions, relationships, hierarchies and single values.',
      Professional: 'Financial and analytical compositions.',
    },
  },
  ru: {
    lead: (n) =>
      `${n} ${ruPlural(n, ['тип', 'типа', 'типов'])} диаграмм — один движок. У всех диаграмм одни и те же пропсы для темы, локали, анимации, состояний, доступности и взаимодействия: освоив одну, вы знаете их все. DrillDown связывает любые из них в детализацию.`,
    groupLeads: {
      Core: 'Диаграммы, из которых состоит большинство дашбордов.',
      Advanced: 'Распределения, взаимосвязи, иерархии и отдельные показатели.',
      Professional: 'Финансовые и аналитические композиции.',
    },
  },
  kk: {
    lead: (n) =>
      `${n} ${kkPlural(n, 'түрлі')} диаграмма — бір қозғалтқыш. Барлық диаграмманың тақырып, локаль, анимация, күйлер, қолжетімділік және өзара әрекеттесу пропстары бірдей: біреуін меңгерсеңіз, бәрін білесіз. DrillDown кез келгенін тереңдеп қарауға біріктіреді.`,
    groupLeads: {
      Core: 'Бақылау тақталарының көбі осы диаграммалардан құралады.',
      Advanced: 'Үлестірімдер, өзара байланыстар, иерархиялар және жеке көрсеткіштер.',
      Professional: 'Қаржылық және аналитикалық композициялар.',
    },
  },
};

const GROUPS: readonly ChartGroup[] = ['Core', 'Advanced', 'Professional'];

/** `HorizontalBarChart` → `Horizontal<wbr>Bar<wbr>Chart`: line breaks only between words. */
function camelBreaks(name: string): ReactNode {
  return name.split(/(?=[A-Z])/).map((part, i) => (i === 0 ? part : [<wbr key={i} />, part]));
}

export function ChartCard({ doc }: { doc: ChartDoc }) {
  const lang = useLang();
  const Thumb = doc.thumbnail;
  return (
    <div className="card chart-card gap-0 overflow-hidden p-0">
      {/* Decorative preview: not focusable, hidden from assistive technology. */}
      <div
        // A fixed-height well: every thumbnail sits at the same height whatever it draws
        // (a calendar is shorter than a bar chart), so the cards' titles line up.
        className="pointer-events-none flex h-[8.5rem] flex-col justify-center border-b border-border bg-preview px-3 pt-3 pb-1"
        aria-hidden="true"
        inert
      >
        <ErrorBoundary label={doc.component}>
          <Thumb />
        </ErrorBoundary>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="flex items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-ink">
            <ChartIcon slug={doc.slug} className="size-4" />
          </span>
          {/* Long names (HorizontalBarChart) wrap between their words, never mid-word. */}
          <Link to={`/charts/${doc.slug}`} className="card-link min-w-0">
            {camelBreaks(doc.component)}
          </Link>
          <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden />
        </h3>
        <p className="text-xs font-medium text-muted-foreground">{doc.title[lang]}</p>
        <p>{doc.summary[lang]}</p>
      </div>
    </div>
  );
}

export function ChartsIndex() {
  const ui = useT();
  const t = useText(TEXT);
  return (
    <article>
      <PageHeader title={ui.pages.charts} lead={t.lead(CHART_TYPES.length)} />
      {GROUPS.map((group) => {
        const docs = CHARTS.filter((c) => c.group === group);
        if (!docs.length) return null;
        return (
          <section key={group} className="doc-section" aria-labelledby={`group-${group}`}>
            <h2 id={`group-${group}`}>
              <span>{ui.chartGroups[group]}</span>
              <Badge variant="secondary" className="tabular-nums">
                {docs.length}
              </Badge>
            </h2>
            <p className="section-lead">{t.groupLeads[group]}</p>
            <BalancedGrid count={docs.length} className="mt-5">
              {docs.map((d) => (
                <ChartCard key={d.slug} doc={d} />
              ))}
            </BalancedGrid>
          </section>
        );
      })}
    </article>
  );
}
