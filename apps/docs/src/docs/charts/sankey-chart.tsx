import { SankeyChart } from '@startupjafari/charts';
import { budgetFlows } from '../../examples/data';
import { baseGroup } from '../props';
import type { ChartDoc } from '../types';

export const sankeyChart: ChartDoc = {
  slug: 'sankey-chart',
  component: 'SankeyChart',
  title: { en: 'Sankey chart', ru: 'Диаграмма Санкея', kk: 'Санкей диаграммасы' },
  group: 'Professional',
  summary: {
    en: 'Flows between stages as bands whose breadth is proportional to the amount.',
    ru: 'Потоки между этапами в виде лент, ширина которых пропорциональна объёму.',
    kk: 'Кезеңдер арасындағы ағындар: ені көлемге пропорционал жолақтар.',
  },
  description: {
    en: (
      <>
        <p>
          Pass one row per flow with <code>source</code>, <code>target</code> and <code>value</code>{' '}
          (other field names via <code>sourceKey</code>, <code>targetKey</code>,{' '}
          <code>valueKey</code>). Nodes are read from the flows; pass <code>nodes</code> to set
          their order, names or colours.
        </p>
        <p>
          Columns follow the longest path from the sources; nodes are placed by iterative relaxation
          so bands stay short and straight. A flow that would close a cycle is left out (it is not
          drawn and not counted), so the diagram always reads in one direction.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Передайте по строке на поток с полями <code>source</code>, <code>target</code> и{' '}
          <code>value</code> (другие имена полей — через <code>sourceKey</code>,{' '}
          <code>targetKey</code>, <code>valueKey</code>). Узлы берутся из потоков; проп{' '}
          <code>nodes</code> задаёт их порядок, имена и цвета.
        </p>
        <p>
          Столбцы строятся по самому длинному пути от источников; узлы расставляются итеративной
          релаксацией, чтобы ленты были короткими и прямыми. Поток, замыкающий цикл, пропускается
          (не рисуется и не учитывается), поэтому диаграмма всегда читается в одном направлении.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          Әр ағынға <code>source</code>, <code>target</code> және <code>value</code> өрістері бар
          бір жол беріңіз (басқа өріс атаулары — <code>sourceKey</code>, <code>targetKey</code>,{' '}
          <code>valueKey</code> арқылы). Түйіндер ағындардан алынады; олардың ретін, атауын және
          түсін <code>nodes</code> пропы арқылы беріңіз.
        </p>
        <p>
          Бағандар көздерден басталатын ең ұзын жол бойынша құрылады; түйіндер итеративті
          релаксациямен орналасады, сондықтан жолақтар қысқа әрі түзу болады. Циклді тұйықтайтын
          ағын алынып тасталады (салынбайды және есептелмейді), сондықтан диаграмма әрқашан бір
          бағытта оқылады.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <SankeyChart
      data={budgetFlows}
      height={120}
      labels={false}
      nodePadding={4}
      tooltip={false}
      animation={false}
      accessibilityTable={false}
    />
  ),
  sections: {
    usage: [
      {
        id: 'sankey-chart/Basic',
        title: { en: 'Flows', ru: 'Потоки', kk: 'Ағындар' },
      },
    ],
    styling: [
      {
        id: 'sankey-chart/Styling',
        title: {
          en: 'Vertical, gradient bands and node colours',
          ru: 'Вертикально, градиентные ленты и цвета узлов',
          kk: 'Тік орналасу, градиентті жолақтар және түйін түстері',
        },
      },
    ],
    interaction: [
      {
        id: 'sankey-chart/Interaction',
        title: {
          en: 'Hover and click',
          ru: 'Наведение и нажатие',
          kk: 'Меңзерді апару және басу',
        },
      },
    ],
    responsive: [
      {
        id: 'sankey-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'sankey-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '← →',
      {
        en: 'Previous / next column (along the flow; ↑ ↓ when vertical)',
        ru: 'Предыдущий / следующий столбец (по направлению потока; ↑ ↓ при вертикальной ориентации)',
        kk: 'Алдыңғы / келесі баған (ағын бағытымен; тік орналасуда ↑ ↓)',
      },
    ],
    [
      '↑ ↓',
      {
        en: 'Node above / below in the column (← → when vertical)',
        ru: 'Узел выше / ниже в столбце (← → при вертикальной ориентации)',
        kk: 'Бағандағы жоғарғы / төменгі түйін (тік орналасуда ← →)',
      },
    ],
    [
      'Home End',
      {
        en: 'First source / last target',
        ru: 'Первый источник / последний приёмник',
        kk: 'Бірінші көз / соңғы қабылдаушы',
      },
    ],
    [
      'Enter',
      {
        en: 'Click the active node (onClick)',
        ru: 'Нажатие на активный узел (onClick)',
        kk: 'Белсенді түйінді басу (onClick)',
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
      title: { en: 'SankeyChart props', ru: 'Пропсы SankeyChart', kk: 'SankeyChart пропстары' },
      props: [
        {
          name: 'data',
          type: 'readonly T[]',
          required: true,
          description: {
            en: 'One row per flow.',
            ru: 'По строке на поток.',
            kk: 'Әр ағынға бір жол.',
          },
        },
        {
          name: 'sourceKey / targetKey / valueKey',
          type: 'keyof T',
          default: "'source' / 'target' / 'value'",
          description: {
            en: 'Fields with the ids of both ends and the amount.',
            ru: 'Поля с идентификаторами обоих концов и объёмом.',
            kk: 'Екі ұштың идентификаторлары мен көлемі бар өрістер.',
          },
        },
        {
          name: 'nodes',
          type: 'readonly { id; name?; color? }[]',
          description: {
            en: 'Node order, display names and colours (others are read from the flows).',
            ru: 'Порядок узлов, отображаемые имена и цвета (остальные узлы берутся из потоков).',
            kk: 'Түйіндердің реті, көрсетілетін атаулары мен түстері (қалғандары ағындардан алынады).',
          },
        },
        {
          name: 'colors',
          type: 'readonly string[]',
          default: { en: 'theme palette', ru: 'палитра темы', kk: 'тақырып палитрасы' },
          description: {
            en: 'Node colours by node order.',
            ru: 'Цвета узлов по порядку.',
            kk: 'Түйіндердің реті бойынша түстер.',
          },
        },
        {
          name: 'orientation',
          type: "'horizontal' | 'vertical'",
          default: "'horizontal'",
          description: {
            en: 'Left to right, or top to bottom.',
            ru: 'Слева направо или сверху вниз.',
            kk: 'Солдан оңға немесе жоғарыдан төменге.',
          },
        },
        {
          name: 'nodeWidth / nodePadding',
          type: 'number',
          default: '12 / 10',
          description: {
            en: 'Node thickness along the flow and gap between nodes of a column, px.',
            ru: 'Толщина узла вдоль потока и зазор между узлами столбца, px.',
            kk: 'Ағын бойындағы түйін қалыңдығы және бағандағы түйіндер арасындағы аралық, px.',
          },
        },
        {
          name: 'align',
          type: "'justify' | 'left' | 'right' | 'center'",
          default: "'justify'",
          description: {
            en: 'Column of nodes without inputs or outputs.',
            ru: 'Столбец узлов без входящих или исходящих потоков.',
            kk: 'Кіріс немесе шығыс ағыны жоқ түйіндердің бағаны.',
          },
        },
        {
          name: 'iterations',
          type: 'number',
          default: '6',
          description: {
            en: 'Relaxation passes of the node placement.',
            ru: 'Число проходов релаксации при расстановке узлов.',
            kk: 'Түйіндерді орналастырудағы релаксация өтулерінің саны.',
          },
        },
        {
          name: 'linkColor',
          type: "'source' | 'target' | 'gradient' | string",
          default: "'source'",
          description: {
            en: 'Band colour: of a node, a gradient between both, or any CSS colour.',
            ru: 'Цвет ленты: цвет узла, градиент между узлами или любой CSS-цвет.',
            kk: 'Жолақ түсі: түйін түсі, екі түйін арасындағы градиент немесе кез келген CSS түсі.',
          },
        },
        {
          name: 'linkOpacity',
          type: 'number',
          default: '0.4',
          description: {
            en: 'Fill opacity of the bands.',
            ru: 'Непрозрачность заливки лент.',
            kk: 'Жолақтар бояуының мөлдірсіздігі.',
          },
        },
        {
          name: 'labels',
          type: 'boolean',
          default: 'true',
          description: {
            en: 'Node names and values next to the nodes.',
            ru: 'Имена и значения рядом с узлами.',
            kk: 'Түйіндердің жанындағы атаулар мен мәндер.',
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
            en: 'Node tooltip (incoming and outgoing), flow tooltip with the share of its source.',
            ru: 'Подсказка узла (входящий и исходящий поток) и потока с долей от источника.',
            kk: 'Түйіннің (кіріс және шығыс ағын) және көз түйіндегі үлесі бар ағынның қалқымалы кеңесі.',
          },
        },
        {
          name: 'onHover / onClick',
          type: '(event: SankeyItemEvent) => void',
          description: {
            en: 'Event with `type` (`node` or `link`), `id`, `name`, `value`, `datum`, `source`, `target`.',
            ru: 'Событие с полями `type` (`node` или `link`), `id`, `name`, `value`, `datum`, `source`, `target`.',
            kk: '`type` (`node` немесе `link`), `id`, `name`, `value`, `datum`, `source`, `target` өрістері бар оқиға.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
