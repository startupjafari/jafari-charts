import type { ReactNode } from 'react';
import { useT, useText, type L } from '../i18n';
import { Callout, Section } from '../ui/Callout';
import { CodeBlock } from '../ui/CodeBlock';
import { Example } from '../ui/Example';
import { PageHeader } from '../ui/page-header';
import { PropsTable, type PropDef } from '../ui/PropsTable';

const PLUGIN: PropDef[] = [
  {
    name: 'name',
    type: 'string',
    required: true,
    description: {
      en: 'Unique name. A chart’s plugin replaces a `ChartProvider` plugin with the same name.',
      ru: 'Уникальное имя. Плагин диаграммы заменяет плагин `ChartProvider` с тем же именем.',
      kk: 'Бірегей атау. Диаграмманың плагині `ChartProvider` ішіндегі аттас плагинді алмастырады.',
    },
  },
  {
    name: 'background',
    type: 'ComponentType<{ chart }>',
    description: {
      en: 'SVG drawn under the data marks.',
      ru: 'SVG под метками данных.',
      kk: 'Деректер белгілерінің астындағы SVG.',
    },
  },
  {
    name: 'foreground',
    type: 'ComponentType<{ chart }>',
    description: {
      en: 'SVG drawn over the data, labels and crosshair.',
      ru: 'SVG поверх данных, подписей и перекрестия.',
      kk: 'Деректердің, жазулардың және айқас сызықтың үстіндегі SVG.',
    },
  },
  {
    name: 'html',
    type: 'ComponentType<{ chart }>',
    description: {
      en: 'HTML over the chart surface (absolutely positioned, no pointer events by default).',
      ru: 'HTML поверх поверхности диаграммы (абсолютное позиционирование, по умолчанию без событий указателя).',
      kk: 'Диаграмма бетінің үстіндегі HTML (абсолютті орналасу, әдепкіде меңзер оқиғаларынсыз).',
    },
  },
  {
    name: 'onHover',
    type: '(event: { item, source }, chart) => void',
    description: {
      en: 'The active item changed (pointer, touch, keyboard, `syncId`, `activeIndex`); `item` is null when nothing is active.',
      ru: 'Сменился активный элемент (указатель, касание, клавиатура, `syncId`, `activeIndex`); `item` равен null, если активного нет.',
      kk: 'Белсенді элемент өзгерді (меңзер, жанасу, пернетақта, `syncId`, `activeIndex`); белсенді элемент жоқ болса, `item` — null.',
    },
  },
  {
    name: 'onClick',
    type: "(event: { item, source: 'pointer' | 'keyboard' }, chart) => void",
    description: {
      en: 'An item was clicked, tapped or chosen with Enter/Space.',
      ru: 'По элементу щёлкнули, коснулись или выбрали его клавишей Enter/Пробел.',
      kk: 'Элементті басты, түртті немесе Enter/Бос орын пернесімен таңдады.',
    },
  },
  {
    name: 'onZoom',
    type: "(event: { axis: 'x' | 'y', domain, instant }, chart) => void",
    description: {
      en: 'The user zoomed or panned (`domain` in data units, `null` for the full extent).',
      ru: 'Пользователь масштабировал или сдвинул ось (`domain` в единицах данных, `null` — весь диапазон).',
      kk: 'Пайдаланушы осьті масштабтады немесе жылжытты (`domain` деректер бірлігінде, `null` — толық ауқым).',
    },
  },
];

interface PageText {
  lead: string;
  experimentalTitle: string;
  experimental: ReactNode;
  builtIn: { title: string; body: ReactNode; example: string; head: [string, string] };
  rows: Array<[string, string]>;
  custom: { title: string; body: ReactNode; example: string };
  provider: { title: string; body: ReactNode };
  api: { title: string; body: ReactNode };
}

const TEXT: L<PageText> = {
  en: {
    lead: 'Plugins add layers to any chart — under or over the data — and observe its interaction: hover, click and zoom. Set them on one chart or on a ChartProvider for every chart below it.',
    experimentalTitle: 'Experimental',
    experimental: (
      <>
        The plugin API is outside semver until a 1.x release declares it stable: a minor version may
        change its shape. The charts’ own props are not affected.
      </>
    ),
    builtIn: {
      title: 'Built-in plugins',
      body: (
        <p>
          Three ready-made plugins, built on the same API you can use. Cartesian-only plugins draw
          nothing on other chart types, so they are safe on a provider.
        </p>
      ),
      example: 'Threshold band, event markers and a watermark',
      head: ['Plugin', 'What it does'],
    },
    rows: [
      [
        'thresholdBandPlugin',
        'Value-axis bands (target, warning zones) and threshold lines, under the data, clipped to the plot.',
      ],
      [
        'eventMarkersPlugin',
        'Vertical markers with labels at x values (releases, incidents); the one next to the active item is emphasised.',
      ],
      [
        'watermarkPlugin',
        'A faint, rotated text in the centre or a small one in a corner (“Draft”, a source line).',
      ],
    ],
    custom: {
      title: 'Writing a plugin',
      body: (
        <p>
          A layer is a React component rendered inside the chart, in chart pixels: it receives{' '}
          <code>chart</code> (the same object as <code>useChart()</code>: size, plot area, scales,
          series, interaction store) and may call <code>useChartCoordinates()</code> to turn data
          values into pixels. Event handlers receive the event and the chart.
        </p>
      ),
      example: 'An average line and a click log',
    },
    provider: {
      title: 'On every chart',
      body: (
        <p>
          <code>ChartProvider</code> plugins apply to every chart below it and add to those of outer
          providers. A chart’s own <code>plugins</code> are added after them; one with the same{' '}
          <code>name</code> replaces the provider’s.
        </p>
      ),
    },
    api: {
      title: 'ChartPlugin',
      body: (
        <p>
          SVG layers are part of SVG, PNG and PDF exports. Layers never receive pointer events
          unless an element opts in with <code>pointer-events: auto</code>.
        </p>
      ),
    },
  },
  ru: {
    lead: 'Плагины добавляют слои к любой диаграмме — под данными или поверх них — и наблюдают за взаимодействием: наведением, щелчком и масштабированием. Задайте их одной диаграмме или ChartProvider — для всех диаграмм внутри него.',
    experimentalTitle: 'Экспериментальный API',
    experimental: (
      <>
        API плагинов не подпадает под semver, пока один из выпусков 1.x не объявит его стабильным:
        минорная версия может изменить его форму. Собственные пропсы диаграмм это не затрагивает.
      </>
    ),
    builtIn: {
      title: 'Встроенные плагины',
      body: (
        <p>
          Три готовых плагина, построенных на том же API, что доступен вам. Плагины только для
          декартовых диаграмм ничего не рисуют на других типах, поэтому их можно задать в
          провайдере.
        </p>
      ),
      example: 'Пороговая полоса, отметки событий и водяной знак',
      head: ['Плагин', 'Что делает'],
    },
    rows: [
      [
        'thresholdBandPlugin',
        'Полосы по оси значений (цель, зоны предупреждения) и пороговые линии под данными, обрезанные по области построения.',
      ],
      [
        'eventMarkersPlugin',
        'Вертикальные отметки с подписями в точках по оси x (релизы, инциденты); отметка рядом с активным элементом выделяется.',
      ],
      [
        'watermarkPlugin',
        'Бледный повёрнутый текст по центру или небольшой в углу («Черновик», источник данных).',
      ],
    ],
    custom: {
      title: 'Свой плагин',
      body: (
        <p>
          Слой — это React-компонент, который отрисовывается внутри диаграммы в её пикселях: он
          получает <code>chart</code> (тот же объект, что <code>useChart()</code>: размеры, область
          построения, шкалы, серии, хранилище взаимодействия) и может вызвать{' '}
          <code>useChartCoordinates()</code>, чтобы перевести значения данных в пиксели. Обработчики
          событий получают событие и диаграмму.
        </p>
      ),
      example: 'Линия среднего и журнал щелчков',
    },
    provider: {
      title: 'На всех диаграммах',
      body: (
        <p>
          Плагины <code>ChartProvider</code> действуют на все диаграммы внутри него и добавляются к
          плагинам внешних провайдеров. Собственные <code>plugins</code> диаграммы добавляются после
          них; плагин с тем же <code>name</code> заменяет плагин провайдера.
        </p>
      ),
    },
    api: {
      title: 'ChartPlugin',
      body: (
        <p>
          SVG-слои входят в экспорт SVG, PNG и PDF. Слои не получают событий указателя, если элемент
          не включил их сам через <code>pointer-events: auto</code>.
        </p>
      ),
    },
  },
  kk: {
    lead: 'Плагиндер кез келген диаграммаға деректердің астына немесе үстіне қабаттар қосады және өзара әрекетті бақылайды: меңзерді апару, басу және масштабтау. Оларды бір диаграммаға немесе ішіндегі барлық диаграммалар үшін ChartProvider-ге беріңіз.',
    experimentalTitle: 'Тәжірибелік API',
    experimental: (
      <>
        1.x шығарылымдарының бірі тұрақты деп жарияламайынша, плагин API-і semver-ге бағынбайды:
        кіші нұсқа оның пішінін өзгертуі мүмкін. Диаграммалардың өз проптарына бұл әсер етпейді.
      </>
    ),
    builtIn: {
      title: 'Кірістірілген плагиндер',
      body: (
        <p>
          Сізге қолжетімді API-дің өзімен жасалған үш дайын плагин. Тек декарттық диаграммаларға
          арналған плагиндер басқа түрлерде ештеңе салмайды, сондықтан оларды провайдерге беруге
          болады.
        </p>
      ),
      example: 'Шекті жолақ, оқиға белгілері және су таңбасы',
      head: ['Плагин', 'Не істейді'],
    },
    rows: [
      [
        'thresholdBandPlugin',
        'Мән осі бойындағы жолақтар (мақсат, ескерту аймақтары) және деректер астындағы, салу аймағымен қиылған шекті сызықтар.',
      ],
      [
        'eventMarkersPlugin',
        'x мәндеріндегі жазулары бар тік белгілер (шығарылымдар, оқыс оқиғалар); белсенді элементтің жанындағысы ерекшеленеді.',
      ],
      [
        'watermarkPlugin',
        'Ортасында бұрылған күңгірт мәтін немесе бұрышта шағын мәтін («Жоба», дереккөз).',
      ],
    ],
    custom: {
      title: 'Өз плагиніңізді жазу',
      body: (
        <p>
          Қабат — диаграмманың ішінде оның пиксельдерімен салынатын React компоненті: ол{' '}
          <code>chart</code> нысанын (<code>useChart()</code> қайтаратын нысан: өлшемдер, салу
          аймағы, шкалалар, сериялар, өзара әрекет қоймасы) алады және деректер мәндерін пиксельге
          айналдыру үшін <code>useChartCoordinates()</code> шақыра алады. Оқиға өңдеушілері оқиға
          мен диаграмманы алады.
        </p>
      ),
      example: 'Орташа мән сызығы және басулар журналы',
    },
    provider: {
      title: 'Барлық диаграммада',
      body: (
        <p>
          <code>ChartProvider</code> плагиндері оның ішіндегі барлық диаграммаға әсер етеді және
          сыртқы провайдерлердің плагиндеріне қосылады. Диаграмманың өз <code>plugins</code>{' '}
          проптары олардан кейін қосылады; аттас (<code>name</code>) плагин провайдердікін
          алмастырады.
        </p>
      ),
    },
    api: {
      title: 'ChartPlugin',
      body: (
        <p>
          SVG қабаттары SVG, PNG және PDF экспортына кіреді. Элемент өзі{' '}
          <code>pointer-events: auto</code> арқылы қоспаса, қабаттар меңзер оқиғаларын алмайды.
        </p>
      ),
    },
  },
};

const PROVIDER = `import { ChartProvider, watermarkPlugin, thresholdBandPlugin } from '@startupjafari/charts';

const plugins = [watermarkPlugin({ text: 'Internal' })];

<ChartProvider plugins={plugins}>
  <Dashboard />
</ChartProvider>;

// One chart adds a band and replaces the provider's watermark (same name)
<LineChart
  data={rows}
  xKey="date"
  yKey="value"
  plugins={[
    thresholdBandPlugin({ bands: [{ from: 80, label: 'Alert' }] }),
    watermarkPlugin({ text: 'Draft' }),
  ]}
/>;`;

export function Plugins() {
  const t = useText(TEXT);
  const ui = useT();
  return (
    <article>
      <PageHeader eyebrow={ui.nav.guides} title={ui.pages.plugins} lead={t.lead} />
      <Callout tone="warning" title={t.experimentalTitle}>
        {t.experimental}
      </Callout>

      <Section id="built-in" title={t.builtIn.title}>
        {t.builtIn.body}
        <Example id="plugins/BuiltIn" title={t.builtIn.example} codeOpen />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {t.builtIn.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.rows.map(([name, what]) => (
                <tr key={name}>
                  <th scope="row">
                    <code>{name}</code>
                  </th>
                  <td>{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="custom" title={t.custom.title}>
        {t.custom.body}
        <Example id="plugins/Custom" title={t.custom.example} codeOpen />
      </Section>

      <Section id="provider" title={t.provider.title}>
        {t.provider.body}
        <CodeBlock code={PROVIDER} />
      </Section>

      <Section id="api" title={t.api.title}>
        {t.api.body}
        <PropsTable props={PLUGIN} caption="ChartPlugin" />
      </Section>
    </article>
  );
}
