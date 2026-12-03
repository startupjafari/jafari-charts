import {
  ListTree,
  Boxes,
  FileDown,
  Puzzle,
  Sun,
  Waypoints,
  Network,
  Share2,
  Earth,
  Activity,
  BookOpen,
  Braces,
  CalendarDays,
  ChartArea,
  ChartBar,
  ChartCandlestick,
  ChartColumn,
  ChartColumnBig,
  ChartColumnIncreasing,
  ChartColumnStacked,
  ChartGantt,
  ChartLine,
  ChartNoAxesCombined,
  ChartPie,
  ChartRadar,
  ChartScatter,
  ChartSpline,
  CircleDashed,
  Component,
  Donut,
  FlaskConical,
  Funnel,
  Gauge,
  GitBranch,
  Grid3x3,
  History,
  House,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Palette,
  Rocket,
  SlidersHorizontal,
  SquareSplitHorizontal,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { createElement, type ReactElement } from 'react';
import { CHARTS } from './docs/charts';
import type { ChartGroup } from './docs/types';
import type { Lang, Messages } from './i18n';
import { SCENES } from './lab/catalog';
import { scenePath } from './lab/context';
import { messagesFor as labMessages } from './lab/i18n';

export interface NavItem {
  /** Language-neutral path. */
  to: string;
  label: string;
  icon: LucideIcon;
  /** Extra words the sidebar filter matches (chart titles in every language). */
  keywords?: string;
  /** Small badge (e.g. chart group). */
  badge?: string;
  /** Sub-pages, listed under the entry (StudentHub's collapsible section). */
  children?: NavItem[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** One icon per chart page: the sidebar reads as a catalogue, not a wall of names. */
const CHART_ICONS: Record<string, LucideIcon> = {
  'line-chart': ChartLine,
  'area-chart': ChartArea,
  'bar-chart': ChartColumn,
  'horizontal-bar-chart': ChartBar,
  'grouped-bar-chart': ChartColumnBig,
  'stacked-bar-chart': ChartColumnStacked,
  'donut-chart': Donut,
  'pie-chart': ChartPie,
  sparkline: Activity,
  'radial-progress-chart': CircleDashed,
  'heatmap-chart': Grid3x3,
  'radar-chart': ChartRadar,
  'scatter-chart': ChartScatter,
  'funnel-chart': Funnel,
  'treemap-chart': SquareSplitHorizontal,
  'gauge-chart': Gauge,
  'waterfall-chart': ChartColumnIncreasing,
  'combo-chart': ChartNoAxesCombined,
  'calendar-heatmap': CalendarDays,
  'stacked-area-chart': Layers,
  'drill-down': ListTree,
  'histogram-chart': ChartSpline,
  'candlestick-chart': ChartCandlestick,
  'timeline-chart': ChartGantt,
  'sunburst-chart': Sun,
  'sankey-chart': Waypoints,
  'tree-chart': Network,
  'network-chart': Share2,
  'geo-chart': Earth,
};

export function chartIcon(slug: string): LucideIcon {
  return CHART_ICONS[slug] ?? ChartLine;
}

/** The chart's icon as an element (`<ChartIcon slug="line-chart" className="size-4" />`). */
export function ChartIcon({ slug, className }: { slug: string; className?: string }): ReactElement {
  return createElement(chartIcon(slug), { className, 'aria-hidden': true });
}

/** Chart entries keep the component name in every language (it is what you import). */
const chartGroup = (group: ChartGroup): NavItem[] =>
  CHARTS.filter((c) => c.group === group).map((c) => ({
    to: `/charts/${c.slug}`,
    label: c.component,
    icon: chartIcon(c.slug),
    keywords: `${c.title.en} ${c.title.ru} ${c.slug}`,
  }));

/** Playground scenes (all but the overview, which is their index page). */
function sceneItems(lang: Lang): NavItem[] {
  const lab = labMessages(lang);
  return SCENES.filter((s) => s.id !== 'overview').map((s) => ({
    to: scenePath(s.id),
    label: lab.scenes[s.id].title,
    icon: s.icon,
    keywords: `${labMessages('en').scenes[s.id].title} ${labMessages('ru').scenes[s.id].title} ${s.id}`,
  }));
}

/** Sidebar navigation in a language. Chart entries come from the chart registry. */
export function navigation(t: Messages, lang: Lang): NavGroup[] {
  return [
    {
      title: t.nav.gettingStarted,
      items: [
        { to: '/', label: t.pages.home, icon: House },
        { to: '/getting-started', label: t.pages.introduction, icon: BookOpen },
        { to: '/installation', label: t.pages.installation, icon: Package },
        { to: '/quick-start', label: t.pages.quickStart, icon: Rocket },
      ],
    },
    {
      title: t.nav.charts,
      items: [{ to: '/charts', label: t.pages.allCharts, icon: LayoutGrid }, ...chartGroup('Core')],
    },
    { title: t.nav.advancedCharts, items: chartGroup('Advanced') },
    { title: t.nav.professionalCharts, items: chartGroup('Professional') },
    {
      title: t.nav.guides,
      items: [
        { to: '/components', label: t.pages.components, icon: Component },
        { to: '/themes', label: t.pages.themes, icon: Palette },
        { to: '/performance', label: t.pages.performance, icon: Zap },
        { to: '/examples', label: t.pages.examples, icon: LayoutDashboard },
        { to: '/export', label: t.pages.exporting, icon: FileDown },
        { to: '/plugins', label: t.pages.plugins, icon: Puzzle },
        { to: '/frameworks', label: t.pages.frameworks, icon: Boxes },
      ],
    },
    {
      title: t.pages.playground,
      items: [
        { to: '/playground', label: t.pages.builder, icon: SlidersHorizontal },
        {
          to: scenePath('overview'),
          label: t.pages.scenes,
          icon: FlaskConical,
          children: sceneItems(lang),
        },
      ],
    },
    {
      title: t.nav.reference,
      items: [
        { to: '/api', label: t.pages.api, icon: Braces },
        { to: '/changelog', label: t.pages.changelog, icon: History },
        { to: '/github', label: t.pages.github, icon: GitBranch },
      ],
    },
  ].filter((g) => g.items.length > 0);
}

/** Flat, ordered list of pages, sub-pages after their parent (for previous/next links). */
export function pageOrder(t: Messages, lang: Lang): NavItem[] {
  return navigation(t, lang).flatMap((g) => g.items.flatMap((i) => [i, ...(i.children ?? [])]));
}

/** The entry of a path and the sidebar group it sits in (sub-pages included). */
export function findPage(
  t: Messages,
  lang: Lang,
  path: string,
): { group: NavGroup; item: NavItem; parent: NavItem | null } | null {
  for (const group of navigation(t, lang)) {
    for (const item of group.items) {
      if (item.to === path) return { group, item, parent: null };
      const child = item.children?.find((c) => c.to === path);
      if (child) return { group, item: child, parent: item };
    }
  }
  return null;
}
