import { SunburstChart } from '@startupjafari/charts';
import { enrolment } from '../../examples/data';
import { baseGroup } from '../props';
import { THUMB_POLAR } from '../thumb';
import type { ChartDoc } from '../types';

export const sunburstChart: ChartDoc = {
  slug: 'sunburst-chart',
  component: 'SunburstChart',
  title: {
    en: 'Sunburst chart',
    ru: 'Диаграмма «солнечные лучи»',
    kk: 'Күн шуағы диаграммасы',
  },
  group: 'Advanced',
  summary: {
    en: 'A hierarchy as rings of arcs: each level one ring, each angle proportional to the value.',
    ru: 'Иерархия в виде колец из дуг: каждый уровень — кольцо, угол дуги пропорционален значению.',
    kk: 'Иерархия доғалардан тұратын сақиналар түрінде: әр деңгей — бір сақина, доға бұрышы мәнге пропорционал.',
  },
  description: {
    en: (
      <>
        <p>
          Takes the same data as <code>TreemapChart</code>: a hierarchy (
          <code>{'{ name, value }'}</code> leaves, <code>{'{ name, children }'}</code> parents) or
          flat rows grouped with <code>groupKey</code>, an optional <code>subgroupKey</code> and{' '}
          <code>labelKey</code>. Top-level categories form the inner ring and get the palette
          colours; deeper rings are lighter shades of their branch.
        </p>
        <p>
          Clicking an arc with children zooms into it: it moves to the centre and the arcs morph to
          their new angles. The centre, Backspace or the breadcrumb zoom out. The centre shows the
          total, or the arc under the pointer.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Принимает те же данные, что и <code>TreemapChart</code>: иерархию (листья —{' '}
          <code>{'{ name, value }'}</code>, родители — <code>{'{ name, children }'}</code>) или
          плоские строки, сгруппированные по <code>groupKey</code>, необязательному{' '}
          <code>subgroupKey</code> и <code>labelKey</code>. Категории верхнего уровня образуют
          внутреннее кольцо и получают цвета палитры; внешние кольца — более светлые оттенки своей
          ветви.
        </p>
        <p>
          Нажатие на дугу с дочерними элементами приближает её: она переходит в центр, а дуги плавно
          перестраиваются. Центр, Backspace или «хлебные крошки» возвращают на уровень выше. В
          центре показана сумма или дуга под указателем.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          <code>TreemapChart</code> қабылдайтын деректерді алады: иерархия (жапырақтар —{' '}
          <code>{'{ name, value }'}</code>, ата-ана түйіндер — <code>{'{ name, children }'}</code>)
          немесе <code>groupKey</code>, міндетті емес <code>subgroupKey</code> және{' '}
          <code>labelKey</code> бойынша топтастырылған бір деңгейлі жолдар. Жоғарғы деңгей санаттары
          ішкі сақинаны құрайды және палитра түстерін алады; сыртқы сақиналар — өз тармағының
          ашығырақ реңктері.
        </p>
        <p>
          Ішкі элементтері бар доғаны басқанда ол жақындатылады: доға ортаға ауысып, қалған доғалар
          жаңа бұрыштарына біркелкі ауысады. Орта, Backspace немесе навигация тізбегі бір деңгей
          жоғары қайтарады. Ортада қосынды немесе меңзер астындағы доға көрсетіледі.
        </p>
      </>
    ),
  },
  thumbnail: () => <SunburstChart data={enrolment} labels={false} {...THUMB_POLAR} />,
  sections: {
    usage: [
      {
        id: 'sunburst-chart/Basic',
        title: { en: 'Hierarchical data', ru: 'Иерархические данные', kk: 'Иерархиялық деректер' },
      },
      {
        id: 'sunburst-chart/Rows',
        title: { en: 'Flat rows', ru: 'Плоские строки', kk: 'Бір деңгейлі жолдар' },
      },
    ],
    styling: [
      {
        id: 'sunburst-chart/Styling',
        title: {
          en: 'Colours, hole, gaps and radius',
          ru: 'Цвета, отверстие, зазоры и скругление',
          kk: 'Түстер, ортаңғы тесік, саңылаулар және дөңгелектеу',
        },
      },
    ],
    interaction: [
      {
        id: 'sunburst-chart/Drilldown',
        title: {
          en: 'Controlled zoom',
          ru: 'Управляемое приближение',
          kk: 'Басқарылатын жақындату',
        },
      },
    ],
    responsive: [
      {
        id: 'sunburst-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'sunburst-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '← →',
      {
        en: 'Previous / next arc of the ring',
        ru: 'Предыдущая / следующая дуга кольца',
        kk: 'Сақинаның алдыңғы / келесі доғасы',
      },
    ],
    [
      '↑ ↓',
      {
        en: 'Parent arc / first child arc',
        ru: 'Родительская дуга / первая дочерняя дуга',
        kk: 'Ата-ана доға / бірінші ішкі доға',
      },
    ],
    [
      'Home End',
      { en: 'First / last arc', ru: 'Первая / последняя дуга', kk: 'Бірінші / соңғы доға' },
    ],
    [
      'Enter',
      {
        en: 'Click; zooms into an arc with children',
        ru: 'Нажатие; дугу с дочерними элементами приближает',
        kk: 'Басу; ішкі элементтері бар доғаны жақындатады',
      },
    ],
    [
      'Backspace',
      {
        en: 'Zoom out one level',
        ru: 'Подняться на уровень выше',
        kk: 'Бір деңгей жоғары көтерілу',
      },
    ],
    [
      'Esc',
      {
        en: 'Clear the active arc',
        ru: 'Сбросить активную дугу',
        kk: 'Белсенді доғаны алып тастау',
      },
    ],
  ],
  props: [
    {
      title: {
        en: 'SunburstChart props',
        ru: 'Пропсы SunburstChart',
        kk: 'SunburstChart пропстары',
      },
      note: {
        en: 'Either hierarchical `data` or flat rows with `groupKey` and `valueKey`, as in `TreemapChart`.',
        ru: 'Либо иерархические данные в `data`, либо плоские строки с `groupKey` и `valueKey`, как в `TreemapChart`.',
        kk: '`TreemapChart` сияқты: `data` ішіндегі иерархиялық деректер немесе `groupKey` пен `valueKey` бар бір деңгейлі жолдар.',
      },
      props: [
        {
          name: 'data',
          type: 'SunburstDatum | readonly SunburstDatum[] | readonly T[]',
          required: true,
          description: {
            en: 'A root node, a list of top-level nodes, or flat rows.',
            ru: 'Корневой узел, список узлов верхнего уровня или плоские строки.',
            kk: 'Түбір түйін, жоғарғы деңгей түйіндерінің тізімі немесе бір деңгейлі жолдар.',
          },
        },
        {
          name: 'groupKey / subgroupKey / labelKey / valueKey',
          type: 'keyof T',
          description: {
            en: 'Flat rows: first ring, optional second ring, arc name and value.',
            ru: 'Плоские строки: первое кольцо, необязательное второе кольцо, имя дуги и значение.',
            kk: 'Бір деңгейлі жолдар: бірінші сақина, міндетті емес екінші сақина, доға атауы және мән.',
          },
        },
        {
          name: 'colors',
          type: 'readonly string[]',
          default: { en: 'theme palette', ru: 'палитра темы', kk: 'тақырып палитрасы' },
          description: {
            en: 'Colours of top-level categories by position.',
            ru: 'Цвета категорий верхнего уровня по порядку.',
            kk: 'Жоғарғы деңгей санаттарының реті бойынша түстер.',
          },
        },
        {
          name: 'hole',
          type: 'number',
          default: '0.3',
          description: {
            en: 'Centre hole as a share of the radius (0–0.9).',
            ru: 'Отверстие в центре как доля радиуса (0–0.9).',
            kk: 'Ортаңғы тесік радиустың үлесі ретінде (0–0.9).',
          },
        },
        {
          name: 'depth',
          type: 'number',
          default: { en: 'every level', ru: 'все уровни', kk: 'барлық деңгей' },
          description: {
            en: 'Rings drawn around the centre; deeper levels appear when zooming in.',
            ru: 'Сколько колец рисовать вокруг центра; более глубокие уровни появляются при приближении.',
            kk: 'Ортаның айналасында салынатын сақиналар саны; тереңірек деңгейлер жақындатқанда көрінеді.',
          },
        },
        {
          name: 'gap / cornerRadius',
          type: 'number',
          default: '1.5 / 2',
          description: {
            en: 'Gap between arcs and rings, and arc corner radius, px.',
            ru: 'Зазор между дугами и кольцами и радиус скругления дуг, px.',
            kk: 'Доғалар мен сақиналар арасындағы саңылау және доға бұрыштарының радиусы, px.',
          },
        },
        {
          name: 'labels',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Names on arcs that fit (along the radius, or across it on wide arcs).',
            ru: 'Имена на дугах, где они помещаются (вдоль радиуса или поперёк на широких дугах).',
            kk: 'Сыятын доғалардағы атаулар (радиус бойымен немесе кең доғаларда көлденең).',
          },
        },
        {
          name: 'centerLabel',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Value and name of the centre (or the hovered arc) in the hole.',
            ru: 'Значение и имя центра (или дуги под указателем) в отверстии.',
            kk: 'Тесік ішінде ортаның (немесе меңзер астындағы доғаның) мәні мен атауы.',
          },
        },
        {
          name: 'drilldown',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Click an arc with children to zoom into it.',
            ru: 'Нажатие на дугу с дочерними элементами приближает её.',
            kk: 'Ішкі элементтері бар доғаны басқанда ол жақындатылады.',
          },
        },
        {
          name: 'drilldownPath / onDrilldownPathChange',
          type: 'readonly string[] / (path: string[]) => void',
          description: {
            en: 'Controlled zoom: names from the top-level category to the arc in the centre (`[]` = everything).',
            ru: 'Управляемое приближение: имена от категории верхнего уровня до дуги в центре (`[]` — всё дерево).',
            kk: 'Басқарылатын жақындату: жоғарғы деңгей санатынан ортадағы доғаға дейінгі атаулар (`[]` — бүкіл ағаш).',
          },
        },
        {
          name: 'valueFormatter',
          type: '(value: number) => string',
          description: {
            en: 'Formats values.',
            ru: 'Форматирует значения.',
            kk: 'Мәндерді пішімдейді.',
          },
        },
        {
          name: 'tooltip',
          type: 'boolean | TooltipOptions',
          default: 'true',
          description: {
            en: 'Arc tooltip with the share of the parent.',
            ru: 'Подсказка дуги с долей от родителя.',
            kk: 'Ата-ана түйіндегі үлесі көрсетілетін доғаның қалқымалы кеңесі.',
          },
        },
        {
          name: 'legend',
          type: 'boolean | LegendOptions',
          default: { en: '2–12 categories', ru: '2–12 категорий', kk: '2–12 санат' },
          description: {
            en: 'Top-level categories; clicking one hides its branch.',
            ru: 'Категории верхнего уровня; нажатие скрывает ветвь.',
            kk: 'Жоғарғы деңгей санаттары; басқанда тармақ жасырылады.',
          },
        },
        {
          name: 'hiddenSeries / defaultHiddenSeries / onHiddenSeriesChange',
          type: 'readonly string[] / (hidden: string[]) => void',
          description: {
            en: 'Hidden top-level categories.',
            ru: 'Скрытые категории верхнего уровня.',
            kk: 'Жасырылған жоғарғы деңгей санаттары.',
          },
        },
        {
          name: 'onHover / onClick',
          type: '(event: SunburstItemEvent) => void',
          description: {
            en: 'Event with `datum`, `key`, `name`, `path`, `value`, `share`, `depth`, `leaf`.',
            ru: 'Событие с полями `datum`, `key`, `name`, `path`, `value`, `share`, `depth`, `leaf`.',
            kk: '`datum`, `key`, `name`, `path`, `value`, `share`, `depth`, `leaf` өрістері бар оқиға.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
