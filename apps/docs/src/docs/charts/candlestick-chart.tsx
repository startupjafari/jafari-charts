import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../../examples/data';
import { CARTESIAN_KEYS, ZOOM_KEYS } from '../keyboard';
import { baseGroup, cartesianGroup } from '../props';
import { THUMB } from '../thumb';
import type { ChartDoc } from '../types';

export const candlestickChart: ChartDoc = {
  slug: 'candlestick-chart',
  component: 'CandlestickChart',
  title: { en: 'Candlestick chart', ru: 'Свечной график', kk: 'Шам графигі' },
  group: 'Professional',
  summary: {
    en: 'Open, high, low and close of each period, with optional volume.',
    ru: 'Открытие, максимум, минимум и закрытие каждого периода, при желании — с объёмом.',
    kk: 'Әр кезеңнің ашылуы, ең жоғары, ең төмен мәні және жабылуы, қажет болса — көлеммен.',
  },
  description: {
    en: (
      <>
        <p>
          Each period is a candle: the body runs from the open to the close, the wick from the low
          to the high. Rising candles (close ≥ open) use the theme’s <code>positive</code> colour,
          falling ones the <code>negative</code> colour, in light and dark mode; override them with{' '}
          <code>colors</code>. <code>volumeKey</code> adds volume bars along the bottom of the plot,
          scaled to the visible days.
        </p>
        <p>
          The chart is a preset of the cartesian bar engine (floating bars with whiskers), so dates
          become bands — weekends and holidays leave no gaps — and tooltips, the keyboard, zoom and
          pan of a window of days, brush and <code>syncId</code> work as in <code>BarChart</code>.
          The value axis covers the wicks and does not force zero in. The tooltip and the data table
          list open, high, low, close, the change and the volume.
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Каждый период — это свеча: тело идёт от открытия до закрытия, тень — от минимума до
          максимума. Растущие свечи (закрытие ≥ открытия) окрашены в цвет темы <code>positive</code>
          , падающие — в <code>negative</code>, в светлой и тёмной теме; свои цвета задаёт{' '}
          <code>colors</code>. <code>volumeKey</code> добавляет столбцы объёма внизу области
          построения, отмасштабированные по видимым дням.
        </p>
        <p>
          Диаграмма — пресет декартового движка столбцов (плавающие столбцы с «усами»), поэтому даты
          становятся полосами — выходные и праздники не оставляют пропусков, — а подсказки,
          клавиатура, масштабирование и сдвиг окна дней, выделение и <code>syncId</code> работают
          как в <code>BarChart</code>. Ось значений охватывает тени и не включает ноль
          принудительно. Подсказка и таблица данных показывают открытие, максимум, минимум,
          закрытие, изменение и объём.
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          Әр кезең — бір шам: денесі ашылудан жабылуға дейін, көлеңкесі ең төмен мәннен ең жоғары
          мәнге дейін созылады. Өсетін шамдар (жабылу ≥ ашылу) тақырыптың <code>positive</code>{' '}
          түсімен, түсетіндері <code>negative</code> түсімен боялады — ашық және қараңғы тақырыпта
          да; жеке түстерді <code>colors</code> береді. <code>volumeKey</code> салу аймағының
          төменгі жағына көрінетін күндер бойынша масштабталған көлем бағаналарын қосады.
        </p>
        <p>
          Диаграмма — декарттық бағана қозғалтқышының пресеті («мұрттары» бар қалқымалы бағаналар),
          сондықтан күндер жолақтарға айналады — демалыс пен мереке күндері бос орын қалдырмайды, —
          ал қалқымалы кеңестер, пернетақта, күндер терезесін масштабтау мен жылжыту, белгілеу және{' '}
          <code>syncId</code> <code>BarChart</code> ішіндегідей жұмыс істейді. Мәндер осі
          көлеңкелерді қамтиды және нөлді мәжбүрлеп қоспайды. Қалқымалы кеңес пен деректер кестесі
          ашылуды, ең жоғары және ең төмен мәнді, жабылуды, өзгерісті және көлемді көрсетеді.
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <CandlestickChart
      data={sharePrice.slice(-24)}
      xKey="date"
      openKey="open"
      highKey="high"
      lowKey="low"
      closeKey="close"
      {...THUMB}
    />
  ),
  sections: {
    usage: [
      {
        id: 'candlestick-chart/Basic',
        title: { en: 'Basic', ru: 'Базовый пример', kk: 'Негізгі мысал' },
      },
      {
        id: 'candlestick-chart/Volume',
        title: { en: 'With volume', ru: 'С объёмом', kk: 'Көлеммен' },
      },
    ],
    styling: [
      {
        id: 'candlestick-chart/Styling',
        title: {
          en: 'Custom colours, thin candles',
          ru: 'Свои цвета, тонкие свечи',
          kk: 'Жеке түстер, жіңішке шамдар',
        },
      },
    ],
    interaction: [
      {
        id: 'candlestick-chart/Interaction',
        title: {
          en: 'Zoom, pan and click',
          ru: 'Масштаб, сдвиг и нажатие',
          kk: 'Масштаб, жылжыту және басу',
        },
      },
    ],
    responsive: [
      {
        id: 'candlestick-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'candlestick-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [...CARTESIAN_KEYS, ...ZOOM_KEYS],
  props: [
    {
      title: {
        en: 'CandlestickChart props',
        ru: 'Пропсы CandlestickChart',
        kk: 'CandlestickChart пропстары',
      },
      note: {
        en: 'Plus the cartesian props except `yKey`, `series`, `y2Axis` and the line options, and the bar options except `labels`.',
        ru: 'А также пропсы декартовых диаграмм, кроме `yKey`, `series`, `y2Axis` и параметров линий, и параметры столбцов, кроме `labels`.',
        kk: 'Сондай-ақ `yKey`, `series`, `y2Axis` және сызық параметрлерінен басқа декарттық пропстар, `labels`-тен басқа бағана параметрлері.',
      },
      props: [
        {
          name: 'openKey / highKey / lowKey / closeKey',
          type: 'NumericKey<T>',
          required: true,
          description: {
            en: 'Fields of the open, high, low and close values. A missing high or low makes the wick span the body.',
            ru: 'Поля открытия, максимума, минимума и закрытия. Без максимума или минимума тень совпадает с телом.',
            kk: 'Ашылу, ең жоғары, ең төмен мән және жабылу өрістері. Ең жоғары не ең төмен мән болмаса, көлеңке денеге тең болады.',
          },
        },
        {
          name: 'volumeKey',
          type: 'NumericKey<T>',
          description: {
            en: 'Traded volume: bars along the bottom, coloured like their candle.',
            ru: 'Объём торгов: столбцы внизу, окрашенные как их свеча.',
            kk: 'Сауда көлемі: төменгі жақтағы, өз шамының түсіндей боялған бағаналар.',
          },
        },
        {
          name: 'volumeHeight',
          type: 'number',
          default: '0.2',
          description: {
            en: 'Share of the plot height the tallest volume bar takes.',
            ru: 'Доля высоты области построения для самого высокого столбца объёма.',
            kk: 'Ең биік көлем бағанасы алатын салу аймағы биіктігінің үлесі.',
          },
        },
        {
          name: 'colors',
          type: '{ up?: string; down?: string }',
          default: 'positive / negative',
          description: {
            en: 'Colours of rising and falling candles.',
            ru: 'Цвета растущих и падающих свечей.',
            kk: 'Өсетін және түсетін шамдардың түстері.',
          },
        },
        {
          name: 'volumeFormatter',
          type: '(value: number) => string',
          description: {
            en: 'Formats volumes (default: compact numbers such as 1.2M).',
            ru: 'Форматирует объёмы (по умолчанию — компактно, например 1,2 млн).',
            kk: 'Көлемдерді пішімдейді (әдепкі бойынша ықшам, мысалы 1,2 млн).',
          },
        },
        {
          name: 'onClick / onHover',
          type: '(e: CandlestickEvent<T>) => void',
          description: {
            en: 'The usual item event plus `open`, `high`, `low`, `close` and `volume`; `value` is the close.',
            ru: 'Обычное событие элемента плюс `open`, `high`, `low`, `close` и `volume`; `value` — закрытие.',
            kk: 'Әдеттегі элемент оқиғасы және `open`, `high`, `low`, `close`, `volume`; `value` — жабылу.',
          },
        },
        {
          name: 'barRadius / maxBarSize / categoryGap',
          type: 'number',
          default: '1 / 14 / 0.35',
          description: {
            en: 'Corner radius, largest width and spacing of the candle bodies.',
            ru: 'Радиус углов, наибольшая ширина и шаг тел свечей.',
            kk: 'Шам денелерінің бұрыш радиусы, ең үлкен ені және аралығы.',
          },
        },
      ],
    },
    cartesianGroup,
    baseGroup,
  ],
};
