import { GanttChart } from '@startupjafari/charts';
import { releasePlan } from '../../examples/data';
import { ZOOM_KEYS } from '../keyboard';
import { baseGroup } from '../props';
import type { ChartDoc } from '../types';

export const timelineChart: ChartDoc = {
  slug: 'timeline-chart',
  component: 'TimelineChart',
  title: {
    en: 'Timeline & Gantt chart',
    ru: 'Временная шкала и диаграмма Ганта',
    kk: 'Уақыт шкаласы және Гант диаграммасы',
  },
  group: 'Professional',
  summary: {
    en: 'Tasks and events from start to end on a time axis, in lanes, with dependencies.',
    ru: 'Задачи и события от начала до конца на оси времени — по дорожкам, с зависимостями.',
    kk: 'Тапсырмалар мен оқиғалар басынан соңына дейін уақыт осінде — жолақтар бойынша, тәуелділіктерімен.',
  },
  description: {
    en: (
      <>
        <p>
          <code>GanttChart</code> draws one row per task, named on the left, in data order.{' '}
          <code>progressKey</code> fills the done part (0–1) of each bar, a task without an end is a
          milestone (◆), and <code>dependenciesKey</code> draws arrows from the end of each
          predecessor (matched by <code>idKey</code>, default the task name) to the start of the
          task, routed around when they overlap. <code>groupKey</code> colours the tasks and adds a
          legend that shows and hides groups.
        </p>
        <p>
          <code>TimelineChart</code> is the same engine with lanes: items with the same{' '}
          <code>laneKey</code> share a row, and items that overlap in time are stacked inside it.
          Names are drawn inside the bars when they fit. Both lay out on the shared cartesian frame
          (time axis at the bottom, lanes on the left); <code>zoom</code> zooms and pans the time
          axis like other time charts. As in horizontal bar charts, <code>y</code> of reference
          lines is the time axis: <code>&lt;ChartReferenceLine y={'{today}'} /&gt;</code>.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          <code>GanttChart</code> рисует по строке на задачу, с названием слева, в порядке данных.{' '}
          <code>progressKey</code> закрашивает выполненную часть (0–1) каждой полосы, задача без
          конца становится вехой (◆), а <code>dependenciesKey</code> рисует стрелки от конца каждой
          предшествующей задачи (сопоставляется по <code>idKey</code>, по умолчанию — по названию) к
          началу задачи, обходя её, если они перекрываются. <code>groupKey</code> окрашивает задачи
          и добавляет легенду, которая показывает и скрывает группы.
        </p>
        <p>
          <code>TimelineChart</code> — тот же движок с дорожками: элементы с одинаковым{' '}
          <code>laneKey</code> делят строку, а пересекающиеся по времени складываются внутри неё.
          Названия выводятся внутри полос, если помещаются. Обе диаграммы строятся на общей
          декартовой сетке (ось времени внизу, дорожки слева); <code>zoom</code> масштабирует и
          сдвигает ось времени, как в других временных диаграммах. Как и в горизонтальных столбчатых
          диаграммах, <code>y</code> опорных линий — это ось времени:{' '}
          <code>&lt;ChartReferenceLine y={'{today}'} /&gt;</code>.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          <code>GanttChart</code> әр тапсырмаға бір жол салады, атауы сол жақта, деректер ретімен.{' '}
          <code>progressKey</code> әр жолақтың орындалған бөлігін (0–1) бояйды, соңы жоқ тапсырма
          кезеңдік белгіге (◆) айналады, ал <code>dependenciesKey</code> әр алдыңғы тапсырманың
          соңынан (<code>idKey</code> бойынша, әдепкіде атауы бойынша сәйкестендіріледі) тапсырманың
          басына қарай нұсқар салады, олар қабаттасса айналып өтеді. <code>groupKey</code>{' '}
          тапсырмаларды бояйды және топтарды көрсетіп-жасыратын шартты белгілерді қосады.
        </p>
        <p>
          <code>TimelineChart</code> — жолақтары бар дәл сол қозғалтқыш: <code>laneKey</code> мәні
          бірдей элементтер бір жолды бөліседі, ал уақыты қабаттасатындар оның ішінде бірінің астына
          бірі орналасады. Атаулар сыйса, жолақтардың ішінде жазылады. Екеуі де ортақ декарттық
          торда салынады (уақыт осі төменде, жолақтар сол жақта); <code>zoom</code> уақыт осін басқа
          уақыт диаграммаларындағыдай масштабтайды және жылжытады. Көлденең бағаналы
          диаграммалардағыдай, тірек сызықтарының <code>y</code> мәні — уақыт осі:{' '}
          <code>&lt;ChartReferenceLine y={'{today}'} /&gt;</code>.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <GanttChart
      data={releasePlan}
      labelKey="task"
      startKey="start"
      endKey="end"
      progressKey="done"
      dependenciesKey="after"
      groupKey="team"
      height={120}
      xAxis={false}
      yAxis={false}
      legend={false}
      tooltip={false}
      animation={false}
      accessibilityTable={false}
    />
  ),
  sections: {
    usage: [
      {
        id: 'timeline-chart/Gantt',
        title: {
          en: 'Gantt: progress, dependencies, milestone',
          ru: 'Гант: прогресс, зависимости, веха',
          kk: 'Гант: орындалу, тәуелділіктер, кезеңдік белгі',
        },
      },
      {
        id: 'timeline-chart/Lanes',
        title: {
          en: 'Timeline with lanes',
          ru: 'Временная шкала с дорожками',
          kk: 'Жолақтары бар уақыт шкаласы',
        },
      },
    ],
    styling: [
      {
        id: 'timeline-chart/Styling',
        title: {
          en: 'Custom colours, labels after the bars',
          ru: 'Свои цвета, подписи после полос',
          kk: 'Жеке түстер, жолақтан кейінгі жазулар',
        },
      },
    ],
    interaction: [
      {
        id: 'timeline-chart/Interaction',
        title: {
          en: 'Zoom the time axis, mark today',
          ru: 'Масштаб оси времени, отметка «сегодня»',
          kk: 'Уақыт осін масштабтау, «бүгін» белгісі',
        },
      },
    ],
    responsive: [
      {
        id: 'timeline-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'timeline-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '← →',
      {
        en: 'Previous / next task (lane by lane, in start order; values are announced)',
        ru: 'Предыдущая / следующая задача (по дорожкам, в порядке начала; значения озвучиваются)',
        kk: 'Алдыңғы / келесі тапсырма (жолақ бойынша, басталу ретімен; мәндер дауыстап оқылады)',
      },
    ],
    [
      '↑ ↓',
      {
        en: 'The task starting nearest in time in the lane above / below',
        ru: 'Задача, ближайшая по времени начала, в дорожке выше / ниже',
        kk: 'Жоғарғы / төменгі жолақтағы басталу уақыты бойынша ең жақын тапсырма',
      },
    ],
    [
      'Home End',
      {
        en: 'First / last task',
        ru: 'Первая / последняя задача',
        kk: 'Бірінші / соңғы тапсырма',
      },
    ],
    [
      'Enter',
      {
        en: 'Click the active task (onClick)',
        ru: 'Нажатие на активную задачу (onClick)',
        kk: 'Белсенді тапсырманы басу (onClick)',
      },
    ],
    [
      'Esc',
      {
        en: 'Clear the active task',
        ru: 'Сбросить активную задачу',
        kk: 'Белсенді тапсырманы алып тастау',
      },
    ],
    ...ZOOM_KEYS,
  ],
  props: [
    {
      title: {
        en: 'TimelineChart and GanttChart props',
        ru: 'Пропсы TimelineChart и GanttChart',
        kk: 'TimelineChart және GanttChart пропстары',
      },
      note: {
        en: '`GanttChart` takes the same props except `laneKey` (one row per task).',
        ru: '`GanttChart` принимает те же пропсы, кроме `laneKey` (по строке на задачу).',
        kk: '`GanttChart` `laneKey`-тен басқа дәл сол пропстарды қабылдайды (әр тапсырмаға бір жол).',
      },
      props: [
        {
          name: 'data',
          type: 'readonly T[]',
          required: true,
          description: {
            en: 'One row per task.',
            ru: 'Строка на задачу.',
            kk: 'Әр тапсырмаға бір жол.',
          },
        },
        {
          name: 'startKey',
          type: 'KeysMatching<T, Date | number | string>',
          required: true,
          description: {
            en: 'Start of each task (Date, timestamp or ISO string).',
            ru: 'Начало каждой задачи (Date, метка времени или строка ISO).',
            kk: 'Әр тапсырманың басы (Date, уақыт белгісі немесе ISO жолы).',
          },
        },
        {
          name: 'endKey',
          type: 'KeysMatching<T, Date | number | string>',
          description: {
            en: 'End of each task; none (or one at the start) makes a milestone.',
            ru: 'Конец каждой задачи; без него (или если он равен началу) задача становится вехой.',
            kk: 'Әр тапсырманың соңы; ол болмаса (немесе басына тең болса) тапсырма кезеңдік белгіге айналады.',
          },
        },
        {
          name: 'labelKey',
          type: 'KeysMatching<T, string | number>',
          description: {
            en: 'Task name: row label (Gantt), bar label, tooltip title.',
            ru: 'Название задачи: подпись строки (Гант), подпись полосы, заголовок подсказки.',
            kk: 'Тапсырма атауы: жол жазуы (Гант), жолақ жазуы, қалқымалы кеңес тақырыбы.',
          },
        },
        {
          name: 'laneKey',
          type: 'KeysMatching<T, string | number>',
          default: { en: 'one row per task', ru: 'строка на задачу', kk: 'әр тапсырмаға бір жол' },
          description: {
            en: 'TimelineChart: tasks with the same value share a lane; overlaps stack inside it.',
            ru: 'TimelineChart: задачи с одинаковым значением делят дорожку; пересечения складываются внутри.',
            kk: 'TimelineChart: мәні бірдей тапсырмалар бір жолақты бөліседі; қабаттасулар оның ішінде орналасады.',
          },
        },
        {
          name: 'groupKey',
          type: 'KeysMatching<T, string | number | boolean>',
          description: {
            en: 'Colours tasks by group and adds a legend that shows and hides groups.',
            ru: 'Окрашивает задачи по группам и добавляет легенду, которая показывает и скрывает группы.',
            kk: 'Тапсырмаларды топ бойынша бояйды және топтарды көрсетіп-жасыратын шартты белгілерді қосады.',
          },
        },
        {
          name: 'progressKey',
          type: 'NumericKey<T>',
          description: {
            en: 'Done share 0–1: solid part over a pale bar.',
            ru: 'Выполненная доля 0–1: сплошная часть поверх бледной полосы.',
            kk: 'Орындалған үлес 0–1: бозғылт жолақ үстіндегі тұтас бөлік.',
          },
        },
        {
          name: 'idKey / dependenciesKey',
          type: 'KeysMatching<T, …>',
          description: {
            en: 'Task ids (default: `labelKey`) and the id or ids each task waits for: arrows.',
            ru: 'Идентификаторы задач (по умолчанию `labelKey`) и id задач, которых ждёт каждая: стрелки.',
            kk: 'Тапсырма идентификаторлары (әдепкіде `labelKey`) және әр тапсырма күтетін id-лер: нұсқарлар.',
          },
        },
        {
          name: 'colorKey / color / colors',
          type: 'string | readonly string[]',
          description: {
            en: 'A colour per task, the colour without groups, colours by group order.',
            ru: 'Цвет каждой задачи, цвет без групп, цвета по порядку групп.',
            kk: 'Әр тапсырманың түсі, топсыз түс, топ ретіндегі түстер.',
          },
        },
        {
          name: 'labels',
          type: "boolean | 'inside' | 'auto'",
          default: {
            en: "'inside' (Gantt: false)",
            ru: "'inside' (Гант: false)",
            kk: "'inside' (Гант: false)",
          },
          description: {
            en: 'Task names inside the bars when they fit; `auto` also after the bar.',
            ru: 'Названия задач внутри полос, если помещаются; `auto` — также после полосы.',
            kk: 'Тапсырма атаулары сыйса жолақ ішінде; `auto` — жолақтан кейін де.',
          },
        },
        {
          name: 'barSize / barRadius / laneGap',
          type: 'number',
          default: '22 / 4 / 0.3',
          description: {
            en: 'Largest bar thickness, corner radius, space between lanes (share of a lane).',
            ru: 'Наибольшая толщина полосы, радиус углов, зазор между дорожками (доля дорожки).',
            kk: 'Жолақтың ең үлкен қалыңдығы, бұрыш радиусы, жолақтар арасы (жолақ үлесі).',
          },
        },
        {
          name: 'xAxis / yAxis / grid',
          type: 'boolean | options',
          description: {
            en: 'Time axis (`format`, `utc`, `tickCount`, `title`), lane labels (`maxLabelWidth`), gridlines (vertical by default).',
            ru: 'Ось времени (`format`, `utc`, `tickCount`, `title`), подписи дорожек (`maxLabelWidth`), сетка (по умолчанию вертикальная).',
            kk: 'Уақыт осі (`format`, `utc`, `tickCount`, `title`), жолақ жазулары (`maxLabelWidth`), тор (әдепкіде тік).',
          },
        },
        {
          name: 'dateFormatter / durationFormatter',
          type: '(value: number) => string',
          description: {
            en: 'Dates and durations (ms) in tooltips and the data table.',
            ru: 'Даты и длительности (мс) в подсказках и таблице данных.',
            kk: 'Қалқымалы кеңестер мен деректер кестесіндегі күндер мен ұзақтықтар (мс).',
          },
        },
        {
          name: 'zoom / xDomain / onXDomainChange / brush / onBrush',
          type: '…',
          description: {
            en: 'Zoom and pan the time axis, controlled or not; brush a time range.',
            ru: 'Масштаб и сдвиг оси времени, управляемые или нет; выделение диапазона времени.',
            kk: 'Уақыт осін масштабтау және жылжыту, басқарылатын немесе жоқ; уақыт ауқымын белгілеу.',
          },
        },
        {
          name: 'hiddenSeries / highlightedSeries / activeIndex',
          type: '…',
          description: {
            en: 'Controlled hidden groups, emphasised group and active task (index into `data`).',
            ru: 'Управляемые скрытые группы, выделенная группа и активная задача (индекс в `data`).',
            kk: 'Басқарылатын жасырын топтар, ерекшеленген топ және белсенді тапсырма (`data` ішіндегі индекс).',
          },
        },
        {
          name: 'onClick / onHover',
          type: '(e: TimelineTaskEvent<T>) => void',
          description: {
            en: 'Receive the row, its index, `start`, `end`, `lane` and `group`.',
            ru: 'Получают строку, её индекс, `start`, `end`, `lane` и `group`.',
            kk: 'Жолды, оның индексін, `start`, `end`, `lane` және `group` мәндерін алады.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
