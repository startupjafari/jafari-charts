import { AreaChart, BarChart, LineChart, ScatterChart, type Renderer } from '@startupjafari/charts';
import {
  Activity,
  Boxes,
  Check,
  ChartLine,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  Database,
  Flame,
  Gauge,
  LayoutDashboard,
  LoaderCircle,
  MousePointer2,
  Move,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  TriangleAlert,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { cn } from '../../lib/cn';
import { Link } from '../../lib/router';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChartCard } from '../../ui/chart-card';
import { EmptyState } from '../../ui/empty-state';
import { Field } from '../../ui/field';
import { SegmentedTabs } from '../../ui/segmented-tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { replaceParams } from '../context';
import { rng } from '../data';
import { enPlural, formatNum, kkPlural, ruPlural, useLang, useT, useText, type L } from '../i18n';
import { ScenePage } from '../scene-page';

/**
 * The speed test: how fast charts draw and respond in the visitor's browser, in three
 * steps — pick a workload, run the test, read the results in plain words.
 *
 * It is also the benchmark fixture. Query params: chart, points, charts, renderer.
 * Exposes `window.__bench` for benchmarks/run.mjs and leak.mjs (production build only).
 */
type Row = { t: number; a: number; b: number };

function makeData(n: number, seed = 1, start = Date.UTC(2020, 0, 1)): Row[] {
  const r = rng(seed);
  let a = 500;
  let b = 300;
  const out: Row[] = new Array(n);
  for (let i = 0; i < n; i++) {
    a += (r() - 0.5) * 20;
    b += (r() - 0.5) * 14;
    out[i] = { t: start + i * 60_000, a, b };
  }
  return out;
}

type ChartProps = {
  data: Row[];
  renderer: Renderer;
  animation: false;
  /** Visible x window (the `pan` step); absent otherwise. */
  xDomain?: readonly [number, number];
  /** Read only new rows on appends (`?incremental=1`). */
  incremental?: boolean;
};
const CHARTS: Record<string, ComponentType<ChartProps>> = {
  line: (p) => <LineChart {...p} xKey="t" series={[{ key: 'a' }, { key: 'b' }]} height={260} />,
  area: (p) => <AreaChart {...p} xKey="t" yKey="a" height={260} />,
  bar: (p) => <BarChart {...p} xKey="t" yKey="a" height={260} />,
  scatter: ({ data, renderer, animation }) => (
    <ScatterChart
      data={data}
      renderer={renderer}
      animation={animation}
      xKey="a"
      yKey="b"
      height={260}
    />
  ),
};

interface BenchConfig {
  chart: string;
  points: number;
  count: number;
  renderer: Renderer;
  incremental?: boolean;
}

function readConfig(): BenchConfig {
  const params = new URLSearchParams(location.search);
  return {
    ...(params.get('incremental') === '1' ? { incremental: true } : {}),
    chart: params.get('chart') ?? 'line',
    points: Number(params.get('points') ?? 365),
    count: Number(params.get('charts') ?? 1),
    renderer: (params.get('renderer') ?? 'svg') as Renderer,
  };
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));

type BenchApi = Record<string, (...args: number[]) => Promise<unknown>>;

declare global {
  interface Window {
    __bench?: BenchApi;
  }
}

type ChartType = 'line' | 'area' | 'bar' | 'scatter';
type RendererChoice = 'svg' | 'canvas' | 'webgl' | 'auto';
/** The test's steps, in the order the full run takes them. */
type StepId = 'mount' | 'update' | 'stream' | 'hover' | 'resize' | 'unmount';
type StepState = 'pending' | 'running' | 'done';
type Metric =
  'mount' | 'update' | 'stream' | 'hoverP50' | 'hoverP95' | 'resize' | 'unmount' | 'domNodes';
/** How a time feels: at once, a noticeable pause, slow. */
type Grade = 'good' | 'ok' | 'bad';
type PresetId = 'typical' | 'dashboard' | 'big' | 'extreme';

interface Preset {
  id: PresetId;
  icon: LucideIcon;
  points: number;
  count: number;
  renderer: RendererChoice;
}

/** Ready-made workloads, from a usual chart to a million points. */
const PRESETS: readonly Preset[] = [
  { id: 'typical', icon: ChartLine, points: 365, count: 1, renderer: 'svg' },
  { id: 'dashboard', icon: LayoutDashboard, points: 1000, count: 10, renderer: 'svg' },
  { id: 'big', icon: Database, points: 100_000, count: 1, renderer: 'canvas' },
  { id: 'extreme', icon: Flame, points: 1_000_000, count: 1, renderer: 'canvas' },
];

const presetOf = (c: BenchConfig) =>
  PRESETS.find((p) => p.points === c.points && p.count === c.count && p.renderer === c.renderer);

interface BenchText {
  setupTitle: string;
  setupLead: string;
  chart: string;
  chartTypes: Record<ChartType, string>;
  load: string;
  presets: Record<PresetId, { title: string; note: string }>;
  loadSummary: (c: {
    count: number;
    points: string;
    pointsCount: number;
    renderer: string;
  }) => string;
  custom: string;
  customLoad: string;
  points: string;
  charts: string;
  renderer: string;
  auto: string;
  rendererNotes: Record<RendererChoice, string>;
  runTitle: string;
  runLead: string;
  run: string;
  runAgain: string;
  reset: string;
  steps: Record<StepId, string>;
  stepStates: Record<StepState, string>;
  manual: string;
  manualLead: string;
  actions: Record<StepId, string>;
  resultsTitle: string;
  resultsLead: string;
  summaryEmpty: string;
  summary: Record<Grade, string>;
  summaryText: (grade: Grade, svg: boolean) => string;
  tiles: Record<Metric, { label: string; hint: string }>;
  grades: { response: Record<Grade, string>; frame: Record<Grade, string> };
  legend: (link: ReactNode) => ReactNode;
  performanceLink: string;
  ms: string;
  nodes: (n: number) => string;
  area: string;
  areaDescription: (c: {
    count: number;
    chart: string;
    points: string;
    pointsCount: number;
    renderer: string;
  }) => string;
  emptyTitle: string;
  emptyDescription: string;
  devNote: (code: (text: string) => ReactNode) => ReactNode;
}

const TEXT: L<BenchText> = {
  en: {
    setupTitle: 'What to test',
    setupLead: 'The kind of chart and how much it has to draw.',
    chart: 'Chart type',
    chartTypes: { line: 'Line', area: 'Area', bar: 'Bar', scatter: 'Scatter' },
    load: 'Workload',
    presets: {
      typical: { title: 'Usual chart', note: 'A year of daily values.' },
      dashboard: { title: 'Dashboard', note: 'Ten charts on one page.' },
      big: { title: 'Big data', note: 'A hundred thousand points.' },
      extreme: { title: 'Extreme', note: 'A million points; the test may take half a minute.' },
    },
    loadSummary: ({ count, points, pointsCount, renderer }) =>
      `${count} ${enPlural(count, ['chart', 'charts'])} · ${points} ${enPlural(pointsCount, ['point', 'points'])} · ${renderer}`,
    custom: 'Fine-tune',
    customLoad: 'Custom workload',
    points: 'Points per chart',
    charts: 'Charts on the page',
    renderer: 'Drawing method',
    auto: 'Auto',
    rendererNotes: {
      svg: 'Vector drawing, sharp at any zoom. Best up to about 10,000 points.',
      canvas: 'Pixel drawing, faster on big data: tens of thousands of points and more.',
      webgl:
        'Drawing on the graphics card, for the largest data on a hardware GPU; falls back to Canvas without WebGL2.',
      auto: 'The library picks SVG, Canvas or WebGL by the amount of data and the graphics card.',
    },
    runTitle: 'Run the test',
    runLead: 'Six steps one after another; usually a couple of seconds.',
    run: 'Run the test',
    runAgain: 'Run again',
    reset: 'Reset',
    steps: {
      mount: 'Draw the charts',
      update: 'Replace the data',
      stream: 'Add a new point',
      hover: 'Move the pointer',
      resize: 'Change the width',
      unmount: 'Remove the charts',
    },
    stepStates: { pending: 'waiting', running: 'in progress', done: 'done' },
    manual: 'Steps one by one',
    manualLead: 'Measure a single action; the charts must be drawn first.',
    actions: {
      mount: 'Draw',
      update: 'Replace data',
      stream: 'Add a point',
      hover: 'Move the pointer',
      resize: 'Narrow to 600 px',
      unmount: 'Remove',
    },
    resultsTitle: 'Results',
    resultsLead: 'Time from an action until its result is on screen. Lower is better.',
    summaryEmpty: 'Run the test: the verdict and the numbers for every step appear here.',
    summary: {
      good: 'Fast',
      ok: 'Works, with noticeable pauses',
      bad: 'Slow on this workload',
    },
    summaryText: (grade, svg) =>
      grade === 'good'
        ? 'Charts appear and respond without delay: everything is smooth on this workload.'
        : grade === 'ok'
          ? `Some actions take a noticeable moment. ${svg ? 'For big data try the Canvas drawing method.' : 'Fewer points or charts make them faster.'}`
          : `Some actions take more than a second. ${svg ? 'Try the Canvas drawing method, or fewer points.' : 'Fewer points or charts make them faster.'}`,
    tiles: {
      mount: { label: 'First draw', hint: 'From the start until the charts are on screen.' },
      update: { label: 'Replacing data', hint: 'All data swapped for new, like a new filter.' },
      stream: { label: 'New point', hint: 'Live data: one point in, the oldest one out.' },
      hoverP50: { label: 'Pointer response', hint: 'A typical move: the median of 60 moves.' },
      hoverP95: { label: 'Pointer, slowest moves', hint: '95 % of the moves were faster.' },
      resize: { label: 'Width change', hint: 'The container narrows to 600 px.' },
      unmount: { label: 'Removal', hint: 'Every chart leaves the page.' },
      domNodes: { label: 'Page elements', hint: 'Elements the charts create; fewer is lighter.' },
    },
    grades: {
      response: { good: 'Instant', ok: 'Noticeable pause', bad: 'Slow' },
      frame: { good: 'Smooth', ok: 'Acceptable', bad: 'Jerky' },
    },
    legend: (link) => (
      <>
        1,000 ms is one second. Under 100 ms an action feels instant; a smooth pointer response
        takes at most two screen frames, about 33 ms. Results depend on the device and the browser;
        the reference measurements are on the {link} page.
      </>
    ),
    performanceLink: 'Performance',
    ms: 'ms',
    nodes: (n) => enPlural(n, ['element', 'elements']),
    area: 'Test charts',
    areaDescription: ({ count, chart, points, pointsCount, renderer }) =>
      `${count} × ${chart} · ${points} ${enPlural(pointsCount, ['point', 'points'])} · ${renderer}, no animations.`,
    emptyTitle: 'The test charts appear here',
    emptyDescription: 'Press “Run the test”: the charts are drawn and every action is timed.',
    devNote: (code) => (
      <>
        For developers: this page is the fixture of {code('pnpm bench')} (address parameters{' '}
        {code('chart')}, {code('points')}, {code('charts')}, {code('renderer')}; API{' '}
        {code('window.__bench')}). The dev server is slower than a production build.
      </>
    ),
  },
  ru: {
    setupTitle: 'Что проверяем',
    setupLead: 'Какая диаграмма и сколько ей нужно нарисовать.',
    chart: 'Тип диаграммы',
    chartTypes: { line: 'Линия', area: 'Область', bar: 'Столбцы', scatter: 'Точки' },
    load: 'Нагрузка',
    presets: {
      typical: { title: 'Обычный график', note: 'Значения за год по дням.' },
      dashboard: { title: 'Дашборд', note: 'Десять диаграмм на одной странице.' },
      big: { title: 'Большие данные', note: 'Сто тысяч точек.' },
      extreme: { title: 'Экстремально', note: 'Миллион точек; тест может идти полминуты.' },
    },
    loadSummary: ({ count, points, pointsCount, renderer }) =>
      `${count} ${ruPlural(count, ['диаграмма', 'диаграммы', 'диаграмм'])} · ${points} ${ruPlural(pointsCount, ['точка', 'точки', 'точек'])} · ${renderer}`,
    custom: 'Точная настройка',
    customLoad: 'Своя нагрузка',
    points: 'Точек на диаграмме',
    charts: 'Диаграмм на странице',
    renderer: 'Способ отрисовки',
    auto: 'Авто',
    rendererNotes: {
      svg: 'Векторная отрисовка, чёткая при любом масштабе. Лучше всего до ~10 000 точек.',
      canvas: 'Растровая отрисовка, быстрее на больших данных: десятки тысяч точек и больше.',
      webgl:
        'Отрисовка на видеокарте — для самых больших данных на аппаратной видеокарте; без WebGL2 переходит на Canvas.',
      auto: 'Библиотека сама выберет SVG, Canvas или WebGL по объёму данных и видеокарте.',
    },
    runTitle: 'Запустите тест',
    runLead: 'Шесть шагов подряд; обычно это пара секунд.',
    run: 'Запустить тест',
    runAgain: 'Запустить ещё раз',
    reset: 'Сбросить',
    steps: {
      mount: 'Рисуем диаграммы',
      update: 'Меняем данные',
      stream: 'Добавляем точку',
      hover: 'Водим курсором',
      resize: 'Меняем ширину',
      unmount: 'Убираем диаграммы',
    },
    stepStates: { pending: 'ждёт', running: 'выполняется', done: 'готово' },
    manual: 'Шаги по отдельности',
    manualLead: 'Замер одного действия; сначала диаграммы нужно нарисовать.',
    actions: {
      mount: 'Нарисовать',
      update: 'Сменить данные',
      stream: 'Добавить точку',
      hover: 'Провести курсором',
      resize: 'Сузить до 600 px',
      unmount: 'Убрать',
    },
    resultsTitle: 'Результаты',
    resultsLead: 'Время от действия до появления результата на экране. Меньше — лучше.',
    summaryEmpty: 'Запустите тест — здесь появятся итог и цифры по каждому шагу.',
    summary: {
      good: 'Работает быстро',
      ok: 'Работает, но с заметными паузами',
      bad: 'Медленно на этой нагрузке',
    },
    summaryText: (grade, svg) =>
      grade === 'good'
        ? 'Диаграммы появляются и откликаются без задержек — на этой нагрузке всё плавно.'
        : grade === 'ok'
          ? `Некоторые действия занимают заметное время. ${svg ? 'Для больших данных попробуйте способ отрисовки Canvas.' : 'Меньше точек или диаграмм — быстрее.'}`
          : `Часть действий занимает больше секунды. ${svg ? 'Попробуйте способ отрисовки Canvas или меньше точек.' : 'Меньше точек или диаграмм — быстрее.'}`,
    tiles: {
      mount: { label: 'Первая отрисовка', hint: 'От запуска до появления диаграмм на экране.' },
      update: {
        label: 'Смена данных',
        hint: 'Все данные заменяются новыми — как при смене фильтра.',
      },
      stream: {
        label: 'Новая точка',
        hint: 'Данные в реальном времени: точка добавляется, самая старая уходит.',
      },
      hoverP50: { label: 'Отклик на курсор', hint: 'Обычное движение: медиана из 60 движений.' },
      hoverP95: { label: 'Курсор, худшие случаи', hint: '95 % движений были быстрее.' },
      resize: { label: 'Изменение ширины', hint: 'Контейнер сужается до 600 px.' },
      unmount: { label: 'Удаление', hint: 'Все диаграммы убираются со страницы.' },
      domNodes: {
        label: 'Элементов на странице',
        hint: 'Сколько элементов создали диаграммы; меньше — легче.',
      },
    },
    grades: {
      response: { good: 'Мгновенно', ok: 'Заметная пауза', bad: 'Медленно' },
      frame: { good: 'Плавно', ok: 'Терпимо', bad: 'Рывками' },
    },
    legend: (link) => (
      <>
        1 000 мс — это одна секунда. До 100 мс действие кажется мгновенным; плавный отклик на курсор
        укладывается в два кадра экрана — около 33 мс. Результат зависит от устройства и браузера;
        эталонные замеры — на странице {link}.
      </>
    ),
    performanceLink: '«Производительность»',
    ms: 'мс',
    nodes: (n) => ruPlural(n, ['элемент', 'элемента', 'элементов']),
    area: 'Тестовые диаграммы',
    areaDescription: ({ count, chart, points, pointsCount, renderer }) =>
      `${count} × «${chart}» · ${points} ${ruPlural(pointsCount, ['точка', 'точки', 'точек'])} · ${renderer}, без анимации.`,
    emptyTitle: 'Здесь появятся тестовые диаграммы',
    emptyDescription:
      'Нажмите «Запустить тест»: диаграммы отрисуются, и тест замерит каждое действие.',
    devNote: (code) => (
      <>
        Для разработчиков: страница служит фикстурой {code('pnpm bench')} (параметры адреса{' '}
        {code('chart')}, {code('points')}, {code('charts')}, {code('renderer')}; API{' '}
        {code('window.__bench')}). Dev-сервер медленнее продакшен-сборки.
      </>
    ),
  },
  kk: {
    setupTitle: 'Нені тексереміз',
    setupLead: 'Диаграмма түрі және ол қанша нәрсе салуы керек.',
    chart: 'Диаграмма түрі',
    chartTypes: { line: 'Сызық', area: 'Аймақ', bar: 'Бағана', scatter: 'Нүкте' },
    load: 'Жүктеме',
    presets: {
      typical: { title: 'Қарапайым график', note: 'Бір жылдың күндік мәндері.' },
      dashboard: { title: 'Бақылау тақтасы', note: 'Бір бетте он диаграмма.' },
      big: { title: 'Үлкен деректер', note: 'Жүз мың нүкте.' },
      extreme: {
        title: 'Шекті жүктеме',
        note: 'Миллион нүкте; сынақ жарты минутқа созылуы мүмкін.',
      },
    },
    loadSummary: ({ count, points, pointsCount, renderer }) =>
      `${count} ${kkPlural(count, ['диаграмма', 'диаграмма'])} · ${points} ${kkPlural(pointsCount, ['нүкте', 'нүкте'])} · ${renderer}`,
    custom: 'Дәл баптау',
    customLoad: 'Өз жүктемеңіз',
    points: 'Диаграммадағы нүктелер',
    charts: 'Беттегі диаграммалар',
    renderer: 'Сызу тәсілі',
    auto: 'Авто',
    rendererNotes: {
      svg: 'Векторлық сызу, кез келген масштабта анық. Шамамен 10 000 нүктеге дейін ең жақсы.',
      canvas: 'Растрлық сызу, үлкен деректерде жылдамырақ: ондаған мың нүкте және одан көп.',
      webgl:
        'Видеокартада сызу — аппараттық видеокартадағы ең үлкен деректер үшін; WebGL2 болмаса, Canvas-қа ауысады.',
      auto: 'Кітапхана деректер көлеміне және видеокартаға қарай SVG, Canvas немесе WebGL таңдайды.',
    },
    runTitle: 'Сынақты іске қосыңыз',
    runLead: 'Қатарынан алты қадам; әдетте бір-екі секунд.',
    run: 'Сынақты іске қосу',
    runAgain: 'Қайта іске қосу',
    reset: 'Қалпына келтіру',
    steps: {
      mount: 'Диаграммаларды саламыз',
      update: 'Деректерді ауыстырамыз',
      stream: 'Нүкте қосамыз',
      hover: 'Меңзерді жүргіземіз',
      resize: 'Енін өзгертеміз',
      unmount: 'Диаграммаларды алып тастаймыз',
    },
    stepStates: { pending: 'күтуде', running: 'орындалуда', done: 'дайын' },
    manual: 'Қадамдарды жеке-жеке',
    manualLead: 'Бір әрекетті өлшеу; алдымен диаграммаларды салу керек.',
    actions: {
      mount: 'Салу',
      update: 'Деректерді ауыстыру',
      stream: 'Нүкте қосу',
      hover: 'Меңзерді жүргізу',
      resize: '600 px-ке тарылту',
      unmount: 'Алып тастау',
    },
    resultsTitle: 'Нәтижелер',
    resultsLead: 'Әрекеттен нәтиженің экранда пайда болуына дейінгі уақыт. Азы — жақсы.',
    summaryEmpty: 'Сынақты іске қосыңыз — мұнда қорытынды мен әр қадамның сандары шығады.',
    summary: {
      good: 'Жылдам жұмыс істейді',
      ok: 'Жұмыс істейді, бірақ байқалатын кідірістер бар',
      bad: 'Бұл жүктемеде баяу',
    },
    summaryText: (grade, svg) =>
      grade === 'good'
        ? 'Диаграммалар кідіріссіз пайда болып, жауап береді — бұл жүктемеде бәрі біркелкі.'
        : grade === 'ok'
          ? `Кейбір әрекеттерге байқалатын уақыт кетеді. ${svg ? 'Үлкен деректер үшін Canvas сызу тәсілін қолданып көріңіз.' : 'Нүкте не диаграмма азырақ болса — жылдамырақ.'}`
          : `Кейбір әрекеттер бір секундтан ұзақ. ${svg ? 'Canvas сызу тәсілін немесе азырақ нүктені қолданып көріңіз.' : 'Нүкте не диаграмма азырақ болса — жылдамырақ.'}`,
    tiles: {
      mount: { label: 'Алғашқы сызу', hint: 'Іске қосудан диаграммалар экранға шыққанға дейін.' },
      update: {
        label: 'Деректерді ауыстыру',
        hint: 'Барлық деректер жаңасына ауысады — сүзгіні ауыстырғандағыдай.',
      },
      stream: {
        label: 'Жаңа нүкте',
        hint: 'Нақты уақыттағы деректер: нүкте қосылып, ең ескісі кетеді.',
      },
      hoverP50: { label: 'Меңзерге жауап', hint: 'Әдеттегі қозғалыс: 60 қозғалыстың медианасы.' },
      hoverP95: {
        label: 'Меңзер, ең баяу жағдайлар',
        hint: 'Қозғалыстардың 95 %-ы жылдамырақ болды.',
      },
      resize: { label: 'Енін өзгерту', hint: 'Контейнер 600 px-ке дейін тарылады.' },
      unmount: { label: 'Алып тастау', hint: 'Барлық диаграмма беттен алынады.' },
      domNodes: {
        label: 'Беттегі элементтер',
        hint: 'Диаграммалар жасаған элементтер саны; азы — жеңілірек.',
      },
    },
    grades: {
      response: { good: 'Лезде', ok: 'Байқалатын кідіріс', bad: 'Баяу' },
      frame: { good: 'Біркелкі', ok: 'Төзімді', bad: 'Секірмелі' },
    },
    legend: (link) => (
      <>
        1 000 мс — бір секунд. 100 мс-ке дейін әрекет лезде сияқты; меңзерге біркелкі жауап экранның
        екі кадрына сыяды — шамамен 33 мс. Нәтиже құрылғы мен браузерге байланысты; эталондық
        өлшеулер {link} бетінде.
      </>
    ),
    performanceLink: '«Өнімділік»',
    ms: 'мс',
    nodes: (n) => kkPlural(n, ['элемент', 'элемент']),
    area: 'Сынақ диаграммалары',
    areaDescription: ({ count, chart, points, pointsCount, renderer }) =>
      `${count} × «${chart}» · ${points} ${kkPlural(pointsCount, ['нүкте', 'нүкте'])} · ${renderer}, анимациясыз.`,
    emptyTitle: 'Сынақ диаграммалары осында шығады',
    emptyDescription:
      '«Сынақты іске қосу» түймесін басыңыз: диаграммалар салынып, әр әрекет өлшенеді.',
    devNote: (code) => (
      <>
        Әзірлеушілерге: бұл бет {code('pnpm bench')} фикстурасы (мекенжай параметрлері{' '}
        {code('chart')}, {code('points')}, {code('charts')}, {code('renderer')}; API{' '}
        {code('window.__bench')}). Dev-сервер продакшен жинағынан баяу.
      </>
    ),
  },
};

const isChartType = (v: string): v is ChartType =>
  v === 'line' || v === 'area' || v === 'bar' || v === 'scatter';

/**
 * The measured area. Everything inside `#bench` counts towards `domNodes`. Memoised: the
 * page's own state (progress, results) changes during a run and must not re-render the
 * charts being timed.
 */
const BenchRunner = memo(function BenchRunner({
  chart,
  points,
  count,
  renderer,
  incremental,
}: BenchConfig) {
  const text = useText(TEXT);
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState(() => makeData(points));
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);
  const [width, setWidth] = useState<number | null>(null);
  const [xDomain, setXDomain] = useState<readonly [number, number] | null>(null);
  const Chart = CHARTS[chart] ?? (CHARTS.line as ComponentType<ChartProps>);

  useEffect(() => {
    /** Time of each synchronous render and commit (no wait for the frame), for `renders`. */
    const renders: number[] = [];
    const time = async (fn: () => void) => {
      const t0 = performance.now();
      flushSync(fn);
      renders.push(performance.now() - t0);
      await frame();
      return performance.now() - t0;
    };
    const api: BenchApi = {
      /** Render and commit times since the last call (the frame-free part of each step). */
      renders: async () => renders.splice(0),
      mount: () => time(() => setMounted(true)),
      unmount: () => time(() => setMounted(false)),
      /** Replaces the dataset (filter switching); the new rows are made before the timer. */
      update: (s = 2) => {
        const next = makeData(points, s);
        return time(() => setData(next));
      },
      /**
       * Live data: `count` new rows at the end of the dataset (the array is made before the
       * timer, as an app would hold it); returns the time until the next frame.
       */
      append: async (count = 1) => {
        const d = dataRef.current;
        const last = d[d.length - 1] as Row;
        const more = makeData(count, d.length + 7, last.t + 60_000);
        const next = d.concat(more);
        return time(() => setData(next));
      },
      /**
       * Zooms the x axis to `fraction` of the data, then pans that window across it in
       * `steps` frames; returns the time of every step (zoom first).
       */
      pan: async (fraction = 0.1, steps = 30) => {
        const d = dataRef.current;
        const t0 = (d[0] as Row).t;
        const span = (d[d.length - 1] as Row).t - t0;
        const w = span * fraction;
        const lat: number[] = [];
        for (let i = 0; i <= steps; i++) {
          const a = t0 + ((span - w) * i) / steps;
          lat.push(await time(() => setXDomain([a, a + w])));
        }
        return lat;
      },
      /** Appends one point and drops the oldest (streaming). */
      stream: () =>
        time(() =>
          setData((d) => {
            const last = d[d.length - 1] as Row;
            return [
              ...d.slice(1),
              { t: last.t + 60_000, a: last.a + Math.sin(d.length) * 5, b: last.b },
            ];
          }),
        ),
      resize: (w = 600) => time(() => setWidth(w)),
      domNodes: async () => document.querySelectorAll('#bench *').length,
      /** Moves the pointer across the first chart; returns per-move latency until the next frame. */
      hover: async (steps = 60) => {
        const el = document.querySelector(
          '#bench svg.jc-surface:last-of-type',
        ) as SVGSVGElement | null;
        if (!el) return [];
        const r = el.getBoundingClientRect();
        const lat: number[] = [];
        for (let i = 0; i < steps; i++) {
          const x = r.left + 50 + ((r.width - 60) * i) / steps;
          const t0 = performance.now();
          el.dispatchEvent(
            new PointerEvent('pointermove', {
              clientX: x,
              clientY: r.top + r.height / 2,
              bubbles: true,
              pointerType: 'mouse',
            }),
          );
          await frame();
          lat.push(performance.now() - t0);
        }
        return lat;
      },
    };
    window.__bench = api;
    return () => {
      if (window.__bench === api) delete window.__bench;
    };
  }, [points]);

  return (
    <>
      <div id="bench" style={{ width: width ?? '100%', maxWidth: '100%' }}>
        {mounted
          ? Array.from({ length: count }, (_, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <Chart
                  data={data}
                  renderer={renderer}
                  animation={false}
                  {...(xDomain ? { xDomain } : {})}
                  {...(incremental ? { incremental } : {})}
                />
              </div>
            ))
          : null}
      </div>
      {!mounted && (
        <EmptyState
          icon={<Play className="size-5" aria-hidden />}
          title={text.emptyTitle}
          description={text.emptyDescription}
        />
      )}
    </>
  );
});

interface Results {
  mount?: number;
  update?: number;
  stream?: number;
  resize?: number;
  unmount?: number;
  hoverP50?: number;
  hoverP95?: number;
  domNodes?: number;
}

const pct = (values: number[], p: number) => {
  const s = [...values].sort((a, b) => a - b);
  return s.length ? (s[Math.min(s.length - 1, Math.floor(s.length * p))] as number) : NaN;
};
const CHART_TYPES: readonly ChartType[] = ['line', 'area', 'bar', 'scatter'];
const POINTS = ['365', '1000', '10000', '100000', '1000000'];
const COUNTS = ['1', '4', '10', '20'];
const STEPS: readonly StepId[] = ['mount', 'update', 'stream', 'hover', 'resize', 'unmount'];

/** Pointer response is judged by the screen frame; the other actions by how long they feel. */
const FRAME_METRICS: ReadonlySet<Metric> = new Set(['hoverP50', 'hoverP95']);

function gradeOf(metric: Metric, ms: number): Grade {
  // An action under 100 ms feels instant, under a second a pause. A pointer response is
  // timed up to the next frame, so even an idle page reads ~16 ms at 60 Hz: within two
  // frames it is smooth, under 100 ms still acceptable.
  const [good, ok] = FRAME_METRICS.has(metric) ? [34, 100] : [100, 1000];
  return ms <= good ? 'good' : ms <= ok ? 'ok' : 'bad';
}

const GRADE_ORDER: readonly Grade[] = ['good', 'ok', 'bad'];
const GRADE_BADGE = { good: 'success', ok: 'warning', bad: 'destructive' } as const;

const TILES: ReadonlyArray<{ metric: Metric; icon: LucideIcon }> = [
  { metric: 'mount', icon: Play },
  { metric: 'update', icon: RefreshCw },
  { metric: 'stream', icon: Waves },
  { metric: 'hoverP50', icon: MousePointer2 },
  { metric: 'hoverP95', icon: Activity },
  { metric: 'resize', icon: Move },
  { metric: 'unmount', icon: Square },
  { metric: 'domNodes', icon: Boxes },
];

/** One of the page's three steps: a numbered card (StudentHub SectionPanel). */
function StepCard({
  n,
  title,
  lead,
  aside,
  className,
  children,
}: {
  n: number;
  title: string;
  lead: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'flex min-w-0 flex-col rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10',
        className,
      )}
    >
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary-ink tabular-nums"
          aria-hidden
        >
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={id} className="m-0 text-sm leading-snug font-semibold">
            {title}
          </h2>
          <p className="m-0 text-xs leading-snug text-muted-foreground">{lead}</p>
        </div>
        {aside}
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">{children}</div>
    </section>
  );
}

/** A disclosure for what most visitors do not need: a chevron button and its panel. */
function Disclosure({
  label,
  open,
  onOpenChange,
  children,
}: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => onOpenChange(!open)}
        className="-mx-1 flex w-fit cursor-pointer items-center gap-1.5 rounded-md px-1 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <ChevronDown
          className={cn(
            'size-4 transition-transform duration-(--motion-control)',
            !open && '-rotate-90',
          )}
          aria-hidden
        />
        {label}
      </button>
      {open ? (
        <div id={id} className="flex flex-col gap-4">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function Bench() {
  const [config, setConfig] = useState(readConfig);
  const [run, setRun] = useState(0);
  const [results, setResults] = useState<Results>({});
  const [progress, setProgress] = useState<Partial<Record<StepId, StepState>>>({});
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [customOpen, setCustomOpen] = useState(() => !presetOf(readConfig()));
  const [manualOpen, setManualOpen] = useState(false);
  const runButton = useRef<HTMLButtonElement>(null);
  const wasBusy = useRef(false);
  const t = useT();
  const { lang } = useLang();
  const text = useText(TEXT);
  const fmtMs = (v: number) =>
    formatNum(lang, v, {
      minimumFractionDigits: v < 100 ? 1 : 0,
      maximumFractionDigits: v < 100 ? 1 : 0,
    });
  const rendererLabel = (r: string) =>
    r === 'auto' ? text.auto : r === 'canvas' ? 'Canvas' : r === 'webgl' ? 'WebGL' : 'SVG';
  const chartName = (c: string) =>
    // English keeps the scenario id ("line"); other languages name the chart type.
    lang === 'en' || !isChartType(c) ? c : text.chartTypes[c];
  const chartTypes = CHART_TYPES.map((value) => ({ value, label: text.chartTypes[value] }));
  const renderers = (['svg', 'canvas', 'webgl', 'auto'] as const).map((value) => ({
    value,
    label: rendererLabel(value),
  }));
  const pointOptions = (
    POINTS.includes(String(config.points)) ? POINTS : [String(config.points), ...POINTS]
  ).map((value) => ({ value, label: formatNum(lang, Number(value)) }));
  const countOptions = (
    COUNTS.includes(String(config.count)) ? COUNTS : [String(config.count), ...COUNTS]
  ).map((value) => ({ value, label: t.sections.chartCount(Number(value)) }));
  const activePreset = presetOf(config);

  // A running test disables the button that started it, which drops the keyboard focus:
  // once it is over, the focus goes back to the run button.
  useEffect(() => {
    if (wasBusy.current && !busy && document.activeElement === document.body) {
      runButton.current?.focus();
    }
    wasBusy.current = busy;
  }, [busy]);

  const configure = (patch: Partial<BenchConfig>) => {
    const next = { ...config, ...patch };
    replaceParams({
      chart: next.chart,
      points: String(next.points),
      charts: String(next.count),
      renderer: next.renderer,
    });
    setConfig(next);
    setResults({});
    setProgress({});
    setMounted(false);
  };

  const reset = () => {
    setRun((r) => r + 1);
    setResults({});
    setProgress({});
    setMounted(false);
  };

  const call = (name: string, ...args: number[]) => {
    const api = window.__bench;
    if (!api?.[name]) throw new Error('Benchmark harness not ready');
    return api[name](...args);
  };
  const domNodes = async () => (await call('domNodes')) as number;

  /** A new, empty bench area (fresh data, full width); resolves once its harness is ready. */
  const fresh = async () => {
    const old = window.__bench;
    setRun((r) => r + 1);
    setMounted(false);
    for (let i = 0; i < 120 && (!window.__bench || window.__bench === old); i++) await frame();
  };

  const actions: Record<StepId, () => Promise<Partial<Results>>> = {
    mount: async () => {
      const ms = (await call('mount')) as number;
      setMounted(true);
      return { mount: ms };
    },
    update: async () => ({ update: (await call('update', 2 + Math.random())) as number }),
    stream: async () => ({ stream: (await call('stream')) as number }),
    hover: async () => {
      const lat = (await call('hover', 60)) as number[];
      return { hoverP50: pct(lat, 0.5), hoverP95: pct(lat, 0.95) };
    },
    resize: async () => ({ resize: (await call('resize', 600)) as number }),
    unmount: async () => {
      const ms = (await call('unmount')) as number;
      setMounted(false);
      return { unmount: ms };
    },
  };

  /** One action from "Steps one by one". */
  const single = async (id: StepId) => {
    setBusy(true);
    try {
      // Let the page settle first: only the action itself is timed.
      await frame();
      const patch = await actions[id]();
      if (id !== 'unmount') patch.domNodes = await domNodes();
      setResults((r) => ({ ...r, ...patch }));
    } finally {
      setBusy(false);
    }
  };

  /** The full test: every step on a fresh area, then the charts are drawn again to look at. */
  const runTest = async () => {
    setBusy(true);
    setResults({});
    setProgress(Object.fromEntries(STEPS.map((s) => [s, 'pending'])));
    try {
      await fresh();
      const measured: Results = {};
      for (const id of STEPS) {
        setProgress((p) => ({ ...p, [id]: 'running' }));
        await frame();
        Object.assign(measured, await actions[id]());
        if (id === 'mount') measured.domNodes = await domNodes();
        setResults({ ...measured });
        setProgress((p) => ({ ...p, [id]: 'done' }));
      }
      await fresh();
      await actions.mount();
    } finally {
      setBusy(false);
    }
  };

  const graded = TILES.flatMap(({ metric }) => {
    const v = results[metric];
    return metric === 'domNodes' || v === undefined ? [] : [gradeOf(metric, v)];
  });
  const overall = graded.length
    ? GRADE_ORDER[Math.max(...graded.map((g) => GRADE_ORDER.indexOf(g)))]
    : undefined;
  const testRan = STEPS.every((s) => progress[s] === 'done');

  return (
    <ScenePage scene="bench" animationSwitch={false}>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <StepCard
          n={1}
          title={text.setupTitle}
          lead={text.setupLead}
          aside={
            activePreset ? null : (
              <Badge variant="secondary" className="shrink-0">
                {text.customLoad}
              </Badge>
            )
          }
        >
          {/* Locked while a test runs: a new set-up would replace the charts being timed. */}
          <fieldset disabled={busy} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            <Field label={text.chart} group>
              {() => (
                <SegmentedTabs
                  items={chartTypes}
                  value={config.chart as ChartType}
                  onChange={(chart) => configure({ chart })}
                  aria-label={text.chart}
                  stretch
                />
              )}
            </Field>
            <div role="group" aria-labelledby="bench-load" className="flex flex-col gap-2">
              <span id="bench-load" className="text-sm font-medium">
                {text.load}
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {PRESETS.map((p) => {
                  const active = activePreset?.id === p.id;
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        configure({ points: p.points, count: p.count, renderer: p.renderer })
                      }
                      className={cn(
                        'flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color] outline-none focus-visible:ring-4 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60',
                        active
                          ? 'border-primary bg-primary/[0.06]'
                          : 'border-border bg-background hover:border-ring/50 dark:bg-input/30',
                      )}
                    >
                      <span className="flex w-full items-center gap-2">
                        <Icon
                          className={cn(
                            'size-4 shrink-0',
                            active ? 'text-primary-ink' : 'text-muted-foreground',
                          )}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {text.presets[p.id].title}
                        </span>
                        {active ? (
                          <Check className="size-4 shrink-0 text-primary-ink" aria-hidden />
                        ) : null}
                      </span>
                      <span className="text-xs text-foreground/80 tabular-nums">
                        {text.loadSummary({
                          count: p.count,
                          points: formatNum(lang, p.points),
                          pointsCount: p.points,
                          renderer: rendererLabel(p.renderer),
                        })}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {text.presets[p.id].note}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <Disclosure label={text.custom} open={customOpen} onOpenChange={setCustomOpen}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={text.points}>
                  {(id) => (
                    <Select
                      value={String(config.points)}
                      onValueChange={(v) => configure({ points: Number(v) })}
                    >
                      <SelectTrigger id={id} size="md">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {pointOptions.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
                <Field label={text.charts}>
                  {(id) => (
                    <Select
                      value={String(config.count)}
                      onValueChange={(v) => configure({ count: Number(v) })}
                    >
                      <SelectTrigger id={id} size="md">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {countOptions.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
              </div>
              <Field label={text.renderer} group>
                {() => (
                  <SegmentedTabs
                    items={renderers}
                    value={config.renderer as RendererChoice}
                    onChange={(renderer) => configure({ renderer })}
                    aria-label={text.renderer}
                    stretch
                  />
                )}
              </Field>
              <p className="-mt-2 text-xs text-muted-foreground">
                {text.rendererNotes[config.renderer as RendererChoice] ?? text.rendererNotes.auto}
              </p>
            </Disclosure>
          </fieldset>
        </StepCard>

        <StepCard n={2} title={text.runTitle} lead={text.runLead}>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              ref={runButton}
              size="lg"
              loading={busy}
              disabled={busy}
              onClick={() => void runTest()}
            >
              <Play aria-hidden />
              {testRan ? text.runAgain : text.run}
            </Button>
            <Button variant="ghost" size="lg" disabled={busy} onClick={reset} className="ml-auto">
              <RotateCcw aria-hidden />
              {text.reset}
            </Button>
          </div>
          <ol className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-2 xl:grid-cols-1">
            {STEPS.map((id, i) => {
              const state = progress[id] ?? 'pending';
              const Icon =
                state === 'done' ? CircleCheck : state === 'running' ? LoaderCircle : CircleDashed;
              return (
                <li
                  key={id}
                  className={cn(
                    'm-0 flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm',
                    state === 'running' && 'bg-primary/[0.06] font-medium',
                    state === 'pending' && 'text-muted-foreground',
                  )}
                >
                  <Icon
                    className={cn(
                      'size-4 shrink-0',
                      state === 'done' && 'text-success',
                      state === 'running' && 'animate-spin text-primary-ink',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="text-muted-foreground tabular-nums">{i + 1}. </span>
                    {text.steps[id]}
                  </span>
                  <span className="sr-only">{text.stepStates[state]}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-auto border-t border-border pt-3">
            <Disclosure label={text.manual} open={manualOpen} onOpenChange={setManualOpen}>
              <p className="-mt-1 text-xs text-muted-foreground">{text.manualLead}</p>
              <div className="flex flex-wrap gap-2">
                {STEPS.map((id) => (
                  <Button
                    key={id}
                    variant="outline"
                    size="sm"
                    disabled={busy || (id === 'mount' ? mounted : !mounted)}
                    onClick={() => void single(id)}
                  >
                    {text.actions[id]}
                  </Button>
                ))}
              </div>
            </Disclosure>
          </div>
        </StepCard>
      </div>

      <StepCard n={3} title={text.resultsTitle} lead={text.resultsLead}>
        <div
          aria-live="polite"
          className={cn(
            'flex items-start gap-3 rounded-xl px-4 py-3',
            overall === undefined
              ? 'bg-muted/60 text-muted-foreground'
              : overall === 'good'
                ? 'bg-success/[0.08] ring-1 ring-success/25'
                : overall === 'ok'
                  ? 'bg-warning/[0.08] ring-1 ring-warning/30'
                  : 'bg-destructive/[0.07] ring-1 ring-destructive/25',
          )}
        >
          {overall === undefined ? (
            <>
              <Gauge className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p className="m-0 text-sm">{text.summaryEmpty}</p>
            </>
          ) : (
            <>
              {overall === 'good' ? (
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
              ) : (
                <TriangleAlert
                  className={cn(
                    'mt-0.5 size-5 shrink-0',
                    overall === 'ok' ? 'text-warning' : 'text-destructive',
                  )}
                  aria-hidden
                />
              )}
              <div className="min-w-0">
                <p className="m-0 font-semibold">{text.summary[overall]}</p>
                <p className="m-0 text-sm text-muted-foreground">
                  {text.summaryText(overall, config.renderer === 'svg')}
                </p>
              </div>
            </>
          )}
        </div>

        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4">
          {TILES.map(({ metric, icon: Icon }) => {
            const value = results[metric];
            const nodes = metric === 'domNodes';
            const grade = value === undefined || nodes ? undefined : gradeOf(metric, value);
            const scale = FRAME_METRICS.has(metric) ? text.grades.frame : text.grades.response;
            return (
              <li
                key={metric}
                className="m-0 flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-background px-3.5 py-3 dark:bg-input/20"
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 truncate">{text.tiles[metric].label}</span>
                </span>
                <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <span
                    className={cn(
                      'text-2xl leading-tight font-semibold tabular-nums',
                      value === undefined && 'text-muted-foreground/60',
                    )}
                  >
                    {value === undefined ? '—' : nodes ? formatNum(lang, value) : fmtMs(value)}
                  </span>
                  {value !== undefined ? (
                    <span className="text-xs text-muted-foreground">
                      {nodes ? text.nodes(value) : text.ms}
                    </span>
                  ) : null}
                  {grade ? (
                    <Badge variant={GRADE_BADGE[grade]} className="ml-auto">
                      {scale[grade]}
                    </Badge>
                  ) : null}
                </span>
                <span className="text-xs leading-snug text-muted-foreground">
                  {text.tiles[metric].hint}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
          {text.legend(
            <Link to="/performance" className="font-medium text-primary-ink underline">
              {text.performanceLink}
            </Link>,
          )}
        </p>
      </StepCard>

      <ChartCard
        id={TEXT.en.area}
        title={text.area}
        description={text.areaDescription({
          count: config.count,
          chart: chartName(config.chart),
          points: formatNum(lang, config.points),
          pointsCount: config.points,
          renderer: rendererLabel(config.renderer),
        })}
      >
        <BenchRunner
          key={`${config.chart}:${config.points}:${config.count}:${config.renderer}:${run}`}
          {...config}
        />
      </ChartCard>

      <p className="m-0 px-0.5 text-xs leading-relaxed text-muted-foreground">
        {text.devNote((s) => (
          <code className="font-mono">{s}</code>
        ))}
      </p>
    </ScenePage>
  );
}
