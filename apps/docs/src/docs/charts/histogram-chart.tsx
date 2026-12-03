import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../../examples/data';
import { CARTESIAN_KEYS, ZOOM_KEYS } from '../keyboard';
import { barGroup, baseGroup, cartesianGroup } from '../props';
import { THUMB } from '../thumb';
import type { ChartDoc } from '../types';

export const histogramChart: ChartDoc = {
  slug: 'histogram-chart',
  component: 'HistogramChart',
  title: { en: 'Histogram', ru: 'Гистограмма', kk: 'Гистограмма' },
  group: 'Advanced',
  summary: {
    en: 'The distribution of raw values: how many fall into each range.',
    ru: 'Распределение исходных значений: сколько их попадает в каждый интервал.',
    kk: 'Бастапқы мәндердің таралуы: әр аралыққа қаншасы түседі.',
  },
  description: {
    en: (
      <>
        <p>
          Pass the raw values — numbers, or rows with <code>valueKey</code> — and the chart bins
          them. <code>bins</code> chooses how: Sturges’ rule (default), Freedman–Diaconis (robust to
          outliers and long tails), Scott, a desired number of bins, or explicit edges. Rule based
          bins get round widths (1, 2 or 5 × 10ⁿ); explicit edges are used as given.
        </p>
        <p>
          The histogram is a preset of the cartesian bar engine: one touching bar per bin, so
          tooltips, the keyboard, zoom and the data table work as in <code>BarChart</code>. Bins of
          different widths are drawn as equal slots labelled with their range; use{' '}
          <code>normalize="density"</code> so their heights stay comparable. Several fields (
          <code>series</code>) share one set of bins and are grouped, or stacked with{' '}
          <code>stacked</code>.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Передайте исходные значения — числа или строки с <code>valueKey</code>, — и диаграмма
          разобьёт их на интервалы. Способ задаёт <code>bins</code>: правило Стёрджеса (по
          умолчанию), Фридмана — Диакониса (устойчиво к выбросам и длинным хвостам), Скотта, нужное
          число интервалов или явные границы. Интервалы по правилам получают круглую ширину (1, 2
          или 5 × 10ⁿ); явные границы используются как есть.
        </p>
        <p>
          Гистограмма — пресет декартового движка столбцов: по одному столбцу без зазоров на
          интервал, поэтому подсказки, клавиатура, масштабирование и таблица данных работают как в{' '}
          <code>BarChart</code>. Интервалы разной ширины рисуются одинаковыми ячейками с подписью
          диапазона; используйте <code>normalize="density"</code>, чтобы их высоты оставались
          сравнимыми. Несколько полей (<code>series</code>) делят общие интервалы и группируются или
          складываются в стопку с <code>stacked</code>.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          Бастапқы мәндерді — сандарды немесе <code>valueKey</code> өрісі бар жолдарды — беріңіз,
          диаграмма оларды аралықтарға бөледі. Тәсілді <code>bins</code> анықтайды: Стёрджес ережесі
          (әдепкі), Фридман — Диаконис ережесі (шығыңқы мәндер мен ұзын құйрықтарға төзімді), Скотт
          ережесі, қажетті аралық саны немесе нақты шекаралар. Ереже бойынша аралықтардың ені
          дөңгелек болады (1, 2 немесе 5 × 10ⁿ); нақты шекаралар берілгендей қолданылады.
        </p>
        <p>
          Гистограмма — декарттық бағана қозғалтқышының пресеті: әр аралыққа арасы ашық емес бір
          бағана, сондықтан қалқымалы кеңестер, пернетақта, масштабтау және деректер кестесі{' '}
          <code>BarChart</code> ішіндегідей жұмыс істейді. Ені әртүрлі аралықтар ауқымы жазылған
          бірдей ұяшықтар ретінде салынады; биіктіктері салыстырмалы болып қалуы үшін{' '}
          <code>normalize="density"</code> қолданыңыз. Бірнеше өріс (<code>series</code>) ортақ
          аралықтарды бөліседі және топталады немесе <code>stacked</code> арқылы бірінің үстіне бірі
          қойылады.
        </p>
      </>
    ),
  },
  thumbnail: () => <HistogramChart data={examScores} valueKey="score" {...THUMB} />,
  sections: {
    usage: [
      {
        id: 'histogram-chart/Basic',
        title: { en: 'Basic', ru: 'Базовый пример', kk: 'Негізгі мысал' },
      },
      {
        id: 'histogram-chart/Rules',
        title: {
          en: 'Long tail: Freedman–Diaconis',
          ru: 'Длинный хвост: правило Фридмана — Диакониса',
          kk: 'Ұзын құйрық: Фридман — Диаконис ережесі',
        },
      },
      {
        id: 'histogram-chart/Thresholds',
        title: {
          en: 'Explicit edges and density',
          ru: 'Явные границы и плотность',
          kk: 'Нақты шекаралар және тығыздық',
        },
      },
      {
        id: 'histogram-chart/Compare',
        title: {
          en: 'Two distributions as shares',
          ru: 'Два распределения в долях',
          kk: 'Үлес түріндегі екі таралу',
        },
      },
    ],
    styling: [
      {
        id: 'histogram-chart/Styling',
        title: {
          en: 'Stacked, square bars, custom colours',
          ru: 'Стопкой, прямые углы, свои цвета',
          kk: 'Үйінді, тік бұрыштар, жеке түстер',
        },
      },
    ],
    interaction: [
      {
        id: 'histogram-chart/Interaction',
        title: {
          en: 'Click a bin, zoom',
          ru: 'Нажатие на интервал, масштаб',
          kk: 'Аралықты басу, масштаб',
        },
      },
    ],
    responsive: [
      {
        id: 'histogram-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'histogram-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [...CARTESIAN_KEYS, ...ZOOM_KEYS],
  props: [
    {
      title: {
        en: 'HistogramChart props',
        ru: 'Пропсы HistogramChart',
        kk: 'HistogramChart пропстары',
      },
      note: {
        en: 'Plus the cartesian props that make sense for bins (axes, grid, tooltip, legend, zoom, `categoryRange`, `valueFormatter`, `label`, `color`) and the bar options.',
        ru: 'А также пропсы декартовых диаграмм, имеющие смысл для интервалов (оси, сетка, подсказка, легенда, масштаб, `categoryRange`, `valueFormatter`, `label`, `color`), и параметры столбцов.',
        kk: 'Сондай-ақ аралықтарға мағынасы бар декарттық пропстар (осьтер, тор, қалқымалы кеңес, шартты белгілер, масштаб, `categoryRange`, `valueFormatter`, `label`, `color`) және бағана параметрлері.',
      },
      props: [
        {
          name: 'data',
          type: 'readonly T[]',
          required: true,
          description: {
            en: 'Raw values: numbers, or rows with `valueKey` / `series` fields.',
            ru: 'Исходные значения: числа или строки с полями `valueKey` / `series`.',
            kk: 'Бастапқы мәндер: сандар немесе `valueKey` / `series` өрістері бар жолдар.',
          },
        },
        {
          name: 'valueKey',
          type: 'NumericKey<T>',
          description: {
            en: 'Field holding the values when `data` holds rows.',
            ru: 'Поле со значениями, если `data` содержит строки.',
            kk: '`data` жолдардан тұрса, мәндер сақталатын өріс.',
          },
        },
        {
          name: 'series',
          type: '{ key; label?; color? }[]',
          description: {
            en: 'Several fields binned on the same bins (legend; grouped or stacked).',
            ru: 'Несколько полей на общих интервалах (легенда; рядом или стопкой).',
            kk: 'Ортақ аралықтарға бөлінген бірнеше өріс (шартты белгілер; қатар немесе үйінді).',
          },
        },
        {
          name: 'bins',
          type: "'sturges' | 'freedman-diaconis' | 'scott' | number | number[]",
          default: "'sturges'",
          description: {
            en: 'A rule, a desired number of bins (nice widths), or ascending edges.',
            ru: 'Правило, желаемое число интервалов (круглая ширина) или границы по возрастанию.',
            kk: 'Ереже, қажетті аралық саны (дөңгелек ен) немесе өсу ретімен шекаралар.',
          },
        },
        {
          name: 'domain',
          type: '[number, number]',
          description: {
            en: 'Range to bin; values outside are not counted.',
            ru: 'Диапазон для разбиения; значения вне его не учитываются.',
            kk: 'Бөлінетін ауқым; одан тыс мәндер есептелмейді.',
          },
        },
        {
          name: 'normalize',
          type: "'count' | 'percent' | 'density'",
          default: "'count'",
          description: {
            en: 'Counts, shares of each series, or share per unit of x (fair for unequal bins). Shares show the count in the tooltip.',
            ru: 'Количество, доли каждого ряда или доля на единицу X (честно для неравных интервалов). Для долей подсказка показывает и количество.',
            kk: 'Саны, әр қатардың үлесі немесе X бірлігіне шаққандағы үлес (тең емес аралықтар үшін әділ). Үлестерде қалқымалы кеңес санын да көрсетеді.',
          },
        },
        {
          name: 'stacked',
          type: 'boolean',
          default: 'false',
          description: {
            en: 'Stack several series in each bin instead of grouping them.',
            ru: 'Складывать несколько рядов стопкой в каждом интервале вместо группировки.',
            kk: 'Бірнеше қатарды әр аралықта топтаудың орнына үйіп қою.',
          },
        },
        {
          name: 'binFormatter',
          type: '(x0: number, x1: number) => string',
          default: '"10–20"',
          description: {
            en: 'Axis and tooltip label of a bin.',
            ru: 'Подпись интервала на оси и в подсказке.',
            kk: 'Аралықтың осьтегі және қалқымалы кеңестегі жазуы.',
          },
        },
        {
          name: 'onClick / onHover',
          type: '(e: HistogramBinEvent) => void',
          description: {
            en: 'Receive the bin (`x0`, `x1`, `label`, `counts`, `values`), the series and its value.',
            ru: 'Получают интервал (`x0`, `x1`, `label`, `counts`, `values`), ряд и его значение.',
            kk: 'Аралықты (`x0`, `x1`, `label`, `counts`, `values`), қатарды және оның мәнін алады.',
          },
        },
      ],
    },
    barGroup,
    cartesianGroup,
    baseGroup,
  ],
};
