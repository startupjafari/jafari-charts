import { NetworkChart } from '@startupjafari/charts';
import { coauthors } from '../../examples/data';
import { ZOOM_KEYS } from '../keyboard';
import { baseGroup } from '../props';
import type { ChartDoc } from '../types';

export const networkChart: ChartDoc = {
  slug: 'network-chart',
  component: 'NetworkChart',
  title: { en: 'Network chart', ru: 'Сетевой граф', kk: 'Желілік граф' },
  group: 'Professional',
  summary: {
    en: 'Nodes and links placed by a deterministic force layout; drag, zoom and pan.',
    ru: 'Узлы и связи, расставленные детерминированной силовой раскладкой; перетаскивание, масштабирование и панорамирование.',
    kk: 'Детерминделген күштік орналасумен қойылған түйіндер мен байланыстар; сүйреу, масштабтау және жылжыту.',
  },
  description: {
    en: (
      <>
        <p>
          Pass <code>nodes</code> (<code>{'{ id, name?, group?, value? }'}</code>) and{' '}
          <code>links</code> (<code>{'{ source, target, value? }'}</code>). Links pull their nodes
          together, nodes repel each other and never overlap. The layout is computed in the core
          with a seeded start and a fixed number of steps: the same data and <code>seed</code>{' '}
          always give the same picture, on the server too. Above 256 nodes the repulsion uses a
          Barnes–Hut quadtree, so large graphs stay fast.
        </p>
        <p>
          Groups get the palette colours and a legend that hides them. Drag a node to move it: it
          stays where it is dropped and its neighbours settle around it. Ctrl/⌘ + wheel or a pinch
          zooms, dragging the background pans a zoomed view.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Передайте <code>nodes</code> (<code>{'{ id, name?, group?, value? }'}</code>) и{' '}
          <code>links</code> (<code>{'{ source, target, value? }'}</code>). Связи притягивают узлы
          друг к другу, узлы отталкиваются и не перекрываются. Раскладка считается в ядре с
          фиксированным начальным состоянием и числом шагов: одни и те же данные и <code>seed</code>{' '}
          всегда дают одну и ту же картинку, в том числе на сервере. Начиная с 256 узлов
          отталкивание считается через квадродерево Барнса–Хата, поэтому большие графы остаются
          быстрыми.
        </p>
        <p>
          Группы получают цвета палитры и легенду, которая их скрывает. Перетащите узел, чтобы
          переместить его: он остаётся там, куда его отпустили, а соседи подстраиваются. Ctrl/⌘ +
          колесо или щипок масштабирует, перетаскивание фона панорамирует увеличенный вид.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          <code>nodes</code> (<code>{'{ id, name?, group?, value? }'}</code>) және{' '}
          <code>links</code> (<code>{'{ source, target, value? }'}</code>) беріңіз. Байланыстар
          түйіндерді бір-біріне тартады, түйіндер бір-бірінен тебіледі және қабаттаспайды. Орналасу
          ядрода бекітілген бастапқы күймен және қадамдардың тұрақты санымен есептеледі: бірдей
          деректер мен <code>seed</code> әрқашан бірдей сурет береді, серверде де. 256 түйіннен
          бастап тебілу Барнс–Хат квадағашы арқылы есептеледі, сондықтан үлкен графтар да жылдам.
        </p>
        <p>
          Топтар палитра түстерін және оларды жасыратын шартты белгілерді алады. Түйінді жылжыту
          үшін оны сүйреңіз: ол жіберілген жерде қалады, ал көршілері оған бейімделеді. Ctrl/⌘ +
          дөңгелек немесе екі саусақпен масштабтауға болады, үлкейтілген көріністе фонды сүйреу оны
          жылжытады.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <NetworkChart
      nodes={coauthors.nodes}
      links={coauthors.links}
      height={120}
      nodeSize={3}
      labels={false}
      legend={false}
      tooltip={false}
      zoom={false}
      draggable={false}
      animation={false}
      accessibilityTable={false}
    />
  ),
  sections: {
    usage: [
      {
        id: 'network-chart/Basic',
        title: { en: 'Nodes and links', ru: 'Узлы и связи', kk: 'Түйіндер мен байланыстар' },
      },
      {
        id: 'network-chart/Large',
        title: {
          en: 'Large graph (canvas)',
          ru: 'Большой граф (canvas)',
          kk: 'Үлкен граф (canvas)',
        },
      },
    ],
    styling: [
      {
        id: 'network-chart/Styling',
        title: {
          en: 'Sizes by value, colours and forces',
          ru: 'Размеры по значению, цвета и силы',
          kk: 'Мән бойынша өлшемдер, түстер және күштер',
        },
      },
    ],
    interaction: [
      {
        id: 'network-chart/Interaction',
        title: {
          en: 'Drag, wheel zoom and click',
          ru: 'Перетаскивание, масштабирование колесом и нажатие',
          kk: 'Сүйреу, дөңгелекпен масштабтау және басу',
        },
      },
    ],
    responsive: [
      {
        id: 'network-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'network-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '← → ↑ ↓',
      {
        en: 'Nearest node in that direction',
        ru: 'Ближайший узел в этом направлении',
        kk: 'Сол бағыттағы ең жақын түйін',
      },
    ],
    [
      'Home End',
      { en: 'First / last node', ru: 'Первый / последний узел', kk: 'Бірінші / соңғы түйін' },
    ],
    [
      'Enter',
      {
        en: 'Click the active node (onClick)',
        ru: 'Нажатие на активный узел (onClick)',
        kk: 'Белсенді түйінді басу (onClick)',
      },
    ],
    ...ZOOM_KEYS,
    [
      'Shift + ← → ↑ ↓',
      {
        en: 'Pan a zoomed view',
        ru: 'Панорамировать увеличенный вид',
        kk: 'Үлкейтілген көріністі жылжыту',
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
      title: { en: 'NetworkChart props', ru: 'Пропсы NetworkChart', kk: 'NetworkChart пропстары' },
      props: [
        {
          name: 'nodes',
          type: 'readonly { id; name?; group?; value? }[]',
          required: true,
          description: {
            en: 'Nodes: id used by the links, display name, group (colour and legend), size value.',
            ru: 'Узлы: id для связей, отображаемое имя, группа (цвет и легенда), значение для размера.',
            kk: 'Түйіндер: байланыстар қолданатын id, көрсетілетін атау, топ (түс және шартты белгі), өлшем мәні.',
          },
        },
        {
          name: 'links',
          type: 'readonly { source; target; value? }[]',
          required: true,
          description: {
            en: 'Undirected links; `value` makes a link thicker and stiffer. Links to unknown ids are ignored.',
            ru: 'Ненаправленные связи; `value` делает связь толще и жёстче. Связи с неизвестными id пропускаются.',
            kk: 'Бағытсыз байланыстар; `value` байланысты жуанырақ әрі қатаңырақ етеді. Белгісіз id-ге байланыстар еленбейді.',
          },
        },
        {
          name: 'colors',
          type: 'readonly string[]',
          default: { en: 'theme palette', ru: 'палитра темы', kk: 'тақырып палитрасы' },
          description: {
            en: 'Group colours, by first appearance.',
            ru: 'Цвета групп в порядке появления.',
            kk: 'Топтардың пайда болу реті бойынша түстер.',
          },
        },
        {
          name: 'nodeSize / linkWidth',
          type: 'number | [min, max]',
          default: '6 / 1',
          description: {
            en: 'A fixed size, px, or a range scaled by `value` (node areas, link widths).',
            ru: 'Постоянный размер в px или диапазон по `value` (площадь узлов, толщина связей).',
            kk: 'Тұрақты өлшем, px, немесе `value` бойынша ауқым (түйін ауданы, байланыс жуандығы).',
          },
        },
        {
          name: 'seed / iterations',
          type: 'number',
          default: '1 / 300',
          description: {
            en: 'Layout seed and number of steps (the cost is bounded by `iterations`).',
            ru: 'Зерно раскладки и число шагов (стоимость ограничена `iterations`).',
            kk: 'Орналасу тұқымы және қадамдар саны (есептеу құны `iterations` арқылы шектеледі).',
          },
        },
        {
          name: 'linkDistance / charge',
          type: 'number',
          default: '30 / 30',
          description: {
            en: 'Rest length of the links and repulsion between nodes (layout units).',
            ru: 'Длина связей в покое и сила отталкивания узлов (единицы раскладки).',
            kk: 'Байланыстардың тыныштықтағы ұзындығы және түйіндердің тебілу күші (орналасу бірліктері).',
          },
        },
        {
          name: 'draggable',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Drag nodes; dropped nodes stay pinned and the graph settles.',
            ru: 'Перетаскивание узлов; отпущенные узлы закрепляются, граф подстраивается.',
            kk: 'Түйіндерді сүйреу; жіберілген түйіндер бекітіледі, граф бейімделеді.',
          },
        },
        {
          name: 'zoom',
          type: "boolean | { wheel?: boolean | 'ctrl' }",
          default: 'true',
          description: {
            en: 'Zoom and pan: Ctrl/⌘ + wheel or pinch, `+`/`-`/`0`; `{ wheel: true }` zooms with a plain wheel.',
            ru: 'Масштабирование и панорамирование: Ctrl/⌘ + колесо или щипок, `+`/`-`/`0`; `{ wheel: true }` — обычным колесом.',
            kk: 'Масштабтау және жылжыту: Ctrl/⌘ + дөңгелек немесе екі саусақ, `+`/`-`/`0`; `{ wheel: true }` — қарапайым дөңгелекпен.',
          },
        },
        {
          name: 'labels',
          type: "boolean | 'auto'",
          default: "'auto'",
          description: {
            en: 'Node names; `auto` shows them when at most 40 nodes are on screen.',
            ru: 'Имена узлов; `auto` показывает их, когда на экране не больше 40 узлов.',
            kk: 'Түйін атаулары; `auto` экранда 40-тан аспайтын түйін болғанда көрсетеді.',
          },
        },
        {
          name: 'legend',
          type: 'boolean | LegendOptions',
          default: { en: '2–12 groups', ru: '2–12 групп', kk: '2–12 топ' },
          description: {
            en: 'Groups; clicking one hides its nodes.',
            ru: 'Группы; нажатие скрывает узлы группы.',
            kk: 'Топтар; басқанда топ түйіндері жасырылады.',
          },
        },
        {
          name: 'hiddenSeries / defaultHiddenSeries / onHiddenSeriesChange',
          type: 'readonly string[] / (hidden: string[]) => void',
          description: {
            en: 'Hidden groups.',
            ru: 'Скрытые группы.',
            kk: 'Жасырылған топтар.',
          },
        },
        {
          name: 'valueFormatter / tooltip',
          type: '(value: number) => string / boolean | TooltipOptions',
          description: {
            en: 'Formats values; tooltip of the node (connections, value) or link.',
            ru: 'Форматирует значения; подсказка узла (связи, значение) или связи.',
            kk: 'Мәндерді пішімдейді; түйіннің (байланыстар, мән) немесе байланыстың қалқымалы кеңесі.',
          },
        },
        {
          name: 'onHover / onClick',
          type: '(event: NetworkItemEvent) => void',
          description: {
            en: 'Event with `type` (`node` or `link`), `datum`, `id`, `name`, `value`; no click after a drag.',
            ru: 'Событие с полями `type` (`node` или `link`), `datum`, `id`, `name`, `value`; после перетаскивания нажатия нет.',
            kk: '`type` (`node` немесе `link`), `datum`, `id`, `name`, `value` өрістері бар оқиға; сүйреуден кейін басу болмайды.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
