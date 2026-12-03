import { TreeChart } from '@startupjafari/charts';
import { budgetTree } from '../../examples/data';
import { baseGroup } from '../props';
import type { ChartDoc } from '../types';

export const treeChart: ChartDoc = {
  slug: 'tree-chart',
  component: 'TreeChart',
  title: { en: 'Tree chart', ru: 'Древовидная диаграмма', kk: 'Ағаш диаграммасы' },
  group: 'Professional',
  summary: {
    en: 'A hierarchy as a node-link diagram: horizontal, vertical or radial, with collapsible branches.',
    ru: 'Иерархия в виде узлов и связей: горизонтально, вертикально или радиально, со сворачиваемыми ветвями.',
    kk: 'Түйіндер мен байланыстар түріндегі иерархия: көлденең, тік немесе радиалды, тармақтары жиналады.',
  },
  description: {
    en: (
      <>
        <p>
          Pass a root node (<code>{'{ name, value?, children? }'}</code>) or a list of top-level
          nodes. The layout is a tidy tree (Reingold–Tilford, Buchheim's linear-time version):
          parents centred over their children, equal subtrees drawn alike, nothing overlapping. It
          stays linear for deep and wide trees.
        </p>
        <p>
          Clicking a parent (or Enter) collapses or expands it, and the tree animates to its new
          shape. Collapsed nodes show how many children they hide. Values are optional; parents sum
          their leaves.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Передайте корневой узел (<code>{'{ name, value?, children? }'}</code>) или список узлов
          верхнего уровня. Раскладка — «аккуратное дерево» (Reingold–Tilford в линейной версии
          Бухгейма): родители по центру над детьми, одинаковые поддеревья выглядят одинаково, ничего
          не пересекается. Время раскладки линейно и для глубоких, и для широких деревьев.
        </p>
        <p>
          Нажатие на родителя (или Enter) сворачивает или разворачивает его, и дерево плавно
          перестраивается. Свёрнутые узлы показывают, сколько детей они скрывают. Значения
          необязательны; у родителей они суммируются по листьям.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          Түбір түйінді (<code>{'{ name, value?, children? }'}</code>) немесе жоғарғы деңгей
          түйіндерінің тізімін беріңіз. Орналасу — «ұқыпты ағаш» (Reingold–Tilford, Бухгеймнің
          сызықтық нұсқасы): ата-ана түйін балаларының ортасында, бірдей ішкі ағаштар бірдей
          салынады, ештеңе қиылыспайды. Терең де, кең де ағаштар үшін уақыт сызықтық.
        </p>
        <p>
          Ата-ана түйінді басқанда (немесе Enter) ол жиналады не ашылады, ал ағаш жаңа пішініне
          біркелкі ауысады. Жиналған түйіндер қанша бала түйінді жасыратынын көрсетеді. Мәндер
          міндетті емес; ата-ана түйіндерде олар жапырақтар бойынша қосылады.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <TreeChart
      data={{ name: 'Budget', children: budgetTree }}
      height={120}
      labels={false}
      nodeRadius={3}
      tooltip={false}
      animation={false}
      accessibilityTable={false}
    />
  ),
  sections: {
    usage: [
      {
        id: 'tree-chart/Basic',
        title: { en: 'Horizontal tree', ru: 'Горизонтальное дерево', kk: 'Көлденең ағаш' },
      },
      {
        id: 'tree-chart/Radial',
        title: { en: 'Radial tree', ru: 'Радиальное дерево', kk: 'Радиалды ағаш' },
      },
    ],
    styling: [
      {
        id: 'tree-chart/Styling',
        title: {
          en: 'Vertical, elbow links, colour and node size',
          ru: 'Вертикально, связи-уголки, цвет и размер узлов',
          kk: 'Тік орналасу, бұрышты байланыстар, түс және түйін өлшемі',
        },
      },
    ],
    interaction: [
      {
        id: 'tree-chart/Interaction',
        title: {
          en: 'Controlled collapsing',
          ru: 'Управляемое сворачивание',
          kk: 'Басқарылатын жинау',
        },
      },
    ],
    responsive: [
      {
        id: 'tree-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'tree-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '→ ←',
      {
        en: 'First child / parent (↓ ↑ in vertical trees)',
        ru: 'Первый дочерний узел / родитель (↓ ↑ в вертикальном дереве)',
        kk: 'Бірінші бала түйін / ата-ана (тік ағашта ↓ ↑)',
      },
    ],
    [
      '↓ ↑',
      {
        en: 'Next / previous node of the same level (→ ← in vertical trees)',
        ru: 'Следующий / предыдущий узел того же уровня (→ ← в вертикальном дереве)',
        kk: 'Сол деңгейдегі келесі / алдыңғы түйін (тік ағашта → ←)',
      },
    ],
    [
      'Home End',
      { en: 'Root / last node', ru: 'Корень / последний узел', kk: 'Түбір / соңғы түйін' },
    ],
    [
      'Enter',
      {
        en: 'Collapse or expand the active node (and onClick)',
        ru: 'Свернуть или развернуть активный узел (и onClick)',
        kk: 'Белсенді түйінді жинау немесе ашу (және onClick)',
      },
    ],
    [
      'Esc',
      {
        en: 'Clear the active node',
        ru: 'Сбросить активный узел',
        kk: 'Белсенді түйінді алып тастау',
      },
    ],
  ],
  props: [
    {
      title: { en: 'TreeChart props', ru: 'Пропсы TreeChart', kk: 'TreeChart пропстары' },
      props: [
        {
          name: 'data',
          type: 'TreeDatum | readonly TreeDatum[]',
          required: true,
          description: {
            en: 'A root node, or top-level nodes (drawn under an unnamed root).',
            ru: 'Корневой узел или узлы верхнего уровня (рисуются под безымянным корнем).',
            kk: 'Түбір түйін немесе жоғарғы деңгей түйіндері (атаусыз түбірдің астында салынады).',
          },
        },
        {
          name: 'orientation',
          type: "'horizontal' | 'vertical' | 'radial'",
          default: "'horizontal'",
          description: {
            en: 'Root on the left, on top, or in the centre.',
            ru: 'Корень слева, сверху или в центре.',
            kk: 'Түбір сол жақта, жоғарыда немесе ортада.',
          },
        },
        {
          name: 'link',
          type: "'curved' | 'straight' | 'step'",
          default: "'curved'",
          description: {
            en: 'Link shape.',
            ru: 'Форма связей.',
            kk: 'Байланыстардың пішіні.',
          },
        },
        {
          name: 'color / nodeRadius',
          type: 'string / number',
          default: {
            en: 'first palette colour / 4.5',
            ru: 'первый цвет палитры / 4.5',
            kk: 'палитраның бірінші түсі / 4.5',
          },
          description: {
            en: 'Node colour and radius, px.',
            ru: 'Цвет и радиус узлов, px.',
            kk: 'Түйіндердің түсі мен радиусы, px.',
          },
        },
        {
          name: 'labels',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Node names (where they fit).',
            ru: 'Имена узлов (где они помещаются).',
            kk: 'Түйін атаулары (сыятын жерде).',
          },
        },
        {
          name: 'collapsible',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Click or Enter collapses and expands parents.',
            ru: 'Нажатие или Enter сворачивает и разворачивает родителей.',
            kk: 'Басу немесе Enter ата-ана түйіндерді жинайды және ашады.',
          },
        },
        {
          name: 'collapsed / defaultCollapsed / onCollapsedChange',
          type: 'readonly string[] / (keys: string[]) => void',
          description: {
            en: 'Collapsed nodes by key: names below the root joined by `/` (`Engineering/Mechanics`).',
            ru: 'Свёрнутые узлы по ключу: имена ниже корня через `/` (`Engineering/Mechanics`).',
            kk: 'Кілт бойынша жиналған түйіндер: түбірден төменгі атаулар `/` арқылы (`Engineering/Mechanics`).',
          },
        },
        {
          name: 'defaultCollapsedDepth',
          type: 'number',
          description: {
            en: 'Parents at this depth and deeper start collapsed (root = 0).',
            ru: 'Родители на этой глубине и глубже изначально свёрнуты (корень = 0).',
            kk: 'Осы тереңдіктегі және одан төменгі ата-ана түйіндер бастапқыда жиналған (түбір = 0).',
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
            en: 'Node tooltip with the path and value.',
            ru: 'Подсказка узла с путём и значением.',
            kk: 'Жолы мен мәні бар түйіннің қалқымалы кеңесі.',
          },
        },
        {
          name: 'onHover / onClick',
          type: '(event: TreeItemEvent) => void',
          description: {
            en: 'Event with `datum`, `key`, `name`, `path`, `depth`, `value`, `leaf`, `collapsed`.',
            ru: 'Событие с полями `datum`, `key`, `name`, `path`, `depth`, `value`, `leaf`, `collapsed`.',
            kk: '`datum`, `key`, `name`, `path`, `depth`, `value`, `leaf`, `collapsed` өрістері бар оқиға.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
