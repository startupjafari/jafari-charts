import { BarChart, DonutChart } from '@startupjafari/charts';
import { enrolment } from '../../examples/data';
import type { ChartDoc } from '../types';

const engineering = enrolment[0]?.children ?? [];

export const drillDown: ChartDoc = {
  slug: 'drill-down',
  component: 'DrillDown',
  title: { en: 'Drill-down', ru: 'Детализация (drill-down)', kk: 'Тереңдеп қарау (drill-down)' },
  group: 'Professional',
  summary: {
    en: 'Click an item to see its breakdown as another chart, to any depth.',
    ru: 'Нажатие на элемент показывает его разбивку другой диаграммой — на любую глубину.',
    kk: 'Элементті басқанда оның құрамы басқа диаграммамен көрсетіледі — кез келген тереңдікке дейін.',
  },
  description: {
    en: (
      <>
        <p>
          <code>DrillDown</code> wraps your charts: it keeps the path through a hierarchy and calls{' '}
          <code>render</code> with the current level. Draw each level with any chart — a donut of
          faculties, bars of a faculty&apos;s departments, then its groups — and spread{' '}
          <code>drill</code> into it: clicking (or pressing Enter on) an item with children opens
          the next level.
        </p>
        <p>
          Breadcrumbs and a back button (also Backspace) lead back up. The clicked shape is cut into
          pieces that flow into the marks of the next chart — a slice becomes the bars of its
          breakdown — and gather back on the way up, whatever the two charts are. Children can be
          nested in the data or loaded on demand with <code>loadChildren</code>, and the path can be
          controlled to keep it in the URL.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          <code>DrillDown</code> — обёртка над вашими диаграммами: она хранит путь по иерархии и
          вызывает <code>render</code> с текущим уровнем. Каждый уровень рисуется любой диаграммой —
          кольцо факультетов, столбцы кафедр факультета, затем его группы, — а в неё передаётся{' '}
          <code>drill</code>: нажатие (или Enter) на элемент с потомками открывает следующий
          уровень.
        </p>
        <p>
          «Хлебные крошки» и кнопка «Назад» (а также Backspace) возвращают наверх. Нажатая фигура
          разрезается на части, которые перетекают в фигуры следующей диаграммы — сектор становится
          столбцами своей разбивки, — а при возврате собираются обратно, какими бы ни были обе
          диаграммы. Потомки могут лежать в данных или загружаться по требованию через{' '}
          <code>loadChildren</code>; путь можно сделать контролируемым и хранить в URL.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          <code>DrillDown</code> — диаграммаларыңызға арналған қабық: ол иерархия бойынша жолды
          сақтайды және <code>render</code> функциясын ағымдағы деңгеймен шақырады. Әр деңгейді кез
          келген диаграммамен салыңыз — факультеттер сақинасы, факультет кафедраларының бағаналары,
          содан кейін оның топтары — және оған <code>drill</code> беріңіз: ұрпақтары бар элементті
          басқанда (немесе Enter) келесі деңгей ашылады.
        </p>
        <p>
          Навигация тізбегі мен «Артқа» батырмасы (сондай-ақ Backspace) жоғары қайтарады. Басылған
          пішін бөліктерге бөлініп, келесі диаграмманың пішіндеріне ағып өтеді — сектор өз құрамының
          бағаналарына айналады, — ал қайтқанда қайта жиналады, екі диаграмма қандай болса да.
          Ұрпақтар деректерде болуы немесе <code>loadChildren</code> арқылы қажет кезде жүктелуі
          мүмкін; жолды басқарылатын етіп, URL-де сақтауға болады.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 8 }}>
      <DonutChart
        data={enrolment}
        labelKey="name"
        valueKey="value"
        height={120}
        legend={false}
        tooltip={false}
        centerLabel={false}
        animation={false}
        accessibilityTable={false}
      />
      <BarChart
        data={engineering}
        xKey="name"
        yKey="value"
        height={120}
        xAxis={{ hidden: true }}
        yAxis={{ hidden: true }}
        grid={false}
        tooltip={false}
        animation={false}
        accessibilityTable={false}
      />
    </div>
  ),
  sections: {
    usage: [
      {
        id: 'drill-down/Basic',
        title: {
          en: 'Donut → bars → bars',
          ru: 'Кольцо → столбцы → столбцы',
          kk: 'Сақина → бағаналар → бағаналар',
        },
      },
      {
        id: 'drill-down/AnyChart',
        title: {
          en: 'Any chart at any level',
          ru: 'Любая диаграмма на любом уровне',
          kk: 'Кез келген деңгейде кез келген диаграмма',
        },
      },
      {
        id: 'drill-down/Async',
        title: {
          en: 'Loading on demand, controlled path',
          ru: 'Загрузка по требованию, контролируемый путь',
          kk: 'Қажет кезде жүктеу, басқарылатын жол',
        },
      },
    ],
    styling: [
      {
        id: 'drill-down/Custom',
        title: {
          en: 'Your own header',
          ru: 'Собственный заголовок',
          kk: 'Өз тақырыбыңыз',
        },
      },
    ],
    interaction: [],
    responsive: [
      {
        id: 'drill-down/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'drill-down/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      'Enter',
      {
        en: 'Open the focused item (the chart’s own keys move between items)',
        ru: 'Открыть выбранный элемент (по элементам — клавиши самой диаграммы)',
        kk: 'Таңдалған элементті ашу (элементтер арасында — диаграмманың өз пернелері)',
      },
    ],
    [
      'Backspace',
      {
        en: 'Up one level',
        ru: 'На уровень выше',
        kk: 'Бір деңгей жоғары',
      },
    ],
  ],
  props: [
    {
      title: { en: 'DrillDown props', ru: 'Пропсы DrillDown', kk: 'DrillDown пропстары' },
      note: {
        en: '`render` receives a `DrillDownLevel`: `items`, `depth`, `path`, `parent`, `drill` (spread into the chart), `canDrill`, `drillInto`, `up`, `goTo`.',
        ru: '`render` получает `DrillDownLevel`: `items`, `depth`, `path`, `parent`, `drill` (передаётся в диаграмму), `canDrill`, `drillInto`, `up`, `goTo`.',
        kk: '`render` `DrillDownLevel` алады: `items`, `depth`, `path`, `parent`, `drill` (диаграммаға беріледі), `canDrill`, `drillInto`, `up`, `goTo`.',
      },
      props: [
        {
          name: 'data',
          type: 'readonly T[]',
          required: true,
          description: {
            en: 'Top-level items; nested items sit in `childrenKey`.',
            ru: 'Элементы верхнего уровня; вложенные лежат в `childrenKey`.',
            kk: 'Жоғарғы деңгей элементтері; ішкілері `childrenKey` өрісінде.',
          },
        },
        {
          name: 'render',
          type: '(level: DrillDownLevel<T>) => ReactNode',
          required: true,
          description: {
            en: 'Draws a level, usually as a chart with `{...level.drill}`.',
            ru: 'Рисует уровень, обычно диаграммой с `{...level.drill}`.',
            kk: 'Деңгейді салады, әдетте `{...level.drill}` берілген диаграммамен.',
          },
        },
        {
          name: 'labelKey / childrenKey / idKey',
          type: 'keyof T',
          default: '"name" / "children" / labelKey',
          description: {
            en: 'Breadcrumb label, children array, and the id used in `path`.',
            ru: 'Подпись в крошках, массив потомков и идентификатор для `path`.',
            kk: 'Тізбектегі жазу, ұрпақтар массиві және `path` үшін идентификатор.',
          },
        },
        {
          name: 'loadChildren',
          type: '(item: T, path: readonly T[]) => Promise<readonly T[]> | readonly T[]',
          description: {
            en: 'Loads children on demand, once per item; errors show a retry button.',
            ru: 'Загружает потомков по требованию, один раз на элемент; при ошибке — кнопка повтора.',
            kk: 'Ұрпақтарды қажет кезде, әр элементке бір рет жүктейді; қате болса — қайталау батырмасы.',
          },
        },
        {
          name: 'isLeaf',
          type: '(item: T) => boolean',
          description: {
            en: 'With `loadChildren`: items that have nothing to load.',
            ru: 'С `loadChildren`: элементы, у которых нечего загружать.',
            kk: '`loadChildren` бар болса: жүктейтін ештеңесі жоқ элементтер.',
          },
        },
        {
          name: 'path / defaultPath / onPathChange',
          type: 'readonly string[] / (path: string[]) => void',
          description: {
            en: 'Ids from the top down; unknown ids are ignored.',
            ru: 'Идентификаторы сверху вниз; неизвестные пропускаются.',
            kk: 'Жоғарыдан төменге идентификаторлар; белгісіздері еленбейді.',
          },
        },
        {
          name: 'onLeafClick',
          type: '(item: T, path: readonly T[]) => void',
          description: {
            en: 'Click on an item without children.',
            ru: 'Нажатие на элемент без потомков.',
            kk: 'Ұрпақтары жоқ элементті басу.',
          },
        },
        {
          name: 'rootLabel',
          type: 'string',
          default: { en: '"All"', ru: '«Все»', kk: '«Барлығы»' },
          description: {
            en: 'Name of the top level in the breadcrumbs.',
            ru: 'Название верхнего уровня в крошках.',
            kk: 'Тізбектегі жоғарғы деңгейдің атауы.',
          },
        },
        {
          name: 'breadcrumbs',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Built-in back button and breadcrumbs.',
            ru: 'Встроенные кнопка «Назад» и крошки.',
            kk: 'Кірістірілген «Артқа» батырмасы мен тізбек.',
          },
        },
        {
          name: 'transition',
          type: "'morph' | 'zoom'",
          default: "'morph'",
          description: {
            en: '`morph`: the clicked shape is cut into pieces that flow into the marks of the next level (with any chart) and gather back on the way up. `zoom`: the level grows out of the clicked point. Levels without a chart, still loading, or with more than 400 marks zoom.',
            ru: '`morph`: нажатая фигура разрезается на части, которые перетекают в фигуры следующего уровня (с любой диаграммой) и собираются обратно при возврате. `zoom`: уровень вырастает из точки нажатия. Уровни без диаграммы, ещё загружающиеся или с более чем 400 фигурами — всегда `zoom`.',
            kk: '`morph`: басылған пішін бөліктерге бөлініп, келесі деңгейдің пішіндеріне ағып өтеді (кез келген диаграммамен) және қайтқанда қайта жиналады. `zoom`: деңгей басылған нүктеден өседі. Диаграммасыз, әлі жүктелетін немесе 400-ден көп пішіні бар деңгейлер — әрқашан `zoom`.',
          },
        },
        {
          name: 'animation',
          type: 'boolean | AnimationOptions',
          default: '760 ms (morph) / 320 ms (zoom)',
          description: {
            en: 'Transition between levels; off with reduced motion.',
            ru: 'Переход между уровнями; отключается при «уменьшении движения».',
            kk: 'Деңгейлер арасындағы ауысу; «қозғалысты азайту» кезінде өшеді.',
          },
        },
        {
          name: 'texts',
          type: 'Partial<DrillDownTexts>',
          description: {
            en: 'Overrides for `all`, `back`, `drilldown`, `drillLevel` (built in for en, ru, kk).',
            ru: 'Переопределения текстов `all`, `back`, `drilldown`, `drillLevel` (встроены для en, ru, kk).',
            kk: '`all`, `back`, `drilldown`, `drillLevel` мәтіндерін қайта анықтау (en, ru, kk үшін кірістірілген).',
          },
        },
        {
          name: 'locale / messages / theme / className / style',
          type: '…',
          description: {
            en: 'As on charts; the charts inside keep their own props.',
            ru: 'Как у диаграмм; у диаграмм внутри — свои пропсы.',
            kk: 'Диаграммалардағыдай; ішіндегі диаграммалардың өз пропстары бар.',
          },
        },
      ],
    },
  ],
};
