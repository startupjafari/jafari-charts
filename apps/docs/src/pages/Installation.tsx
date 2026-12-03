import type { ReactNode } from 'react';
import { useT, useText, type L } from '../i18n';
import { Link } from '../lib/router';
import { VERSION } from '../lib/version';
import { Callout, Section } from '../ui/Callout';
import { PageHeader } from '../ui/page-header';
import { CodeBlock } from '../ui/CodeBlock';

const ENTRY_POINTS = [
  '@startupjafari/charts',
  '@startupjafari/charts/core',
  '@startupjafari/charts/themes',
  '@startupjafari/charts/export',
  '@startupjafari/charts/styles.css',
] as const;

type EntryPoint = (typeof ENTRY_POINTS)[number];

interface InstallationText {
  lead: string;
  onNpmTitle: string;
  onNpm: string;
  install: string;
  peers: ReactNode;
  upgrading: string;
  upgradingLead: ReactNode;
  upgradingItems: ReactNode[];
  entryPoints: string;
  importCol: string;
  contentsCol: string;
  entries: Record<EntryPoint, ReactNode>;
  styles: string;
  stylesText: ReactNode;
  ssr: string;
  ssrText: ReactNode;
  useClient: ReactNode;
  typescript: string;
  typescriptText: ReactNode;
  notNumeric: string;
  exportTitle: string;
  exportText: string;
  next: ReactNode;
}

const TEXT: L<InstallationText> = {
  en: {
    lead: 'One package, two peer dependencies, no CSS import required.',
    onNpmTitle: `On npm: ${VERSION}`,
    onNpm:
      'Every package is published under the @startupjafari scope, all with the same version. From 1.0 a breaking change to the public API comes only with a new major version; the changelog lists every change.',
    install: 'Install',
    peers: (
      <>
        <code>react</code> and <code>react-dom</code> 18.2 or newer are peer dependencies. There are
        no other runtime dependencies.
      </>
    ),
    upgrading: 'Upgrading from 0.1',
    upgradingLead: (
      <>
        Code that uses the charts, components and documented helpers keeps compiling and working
        after the update. A few rarely used things changed, each listed in the changelog with its
        migration. What you may notice:
      </>
    ),
    upgradingItems: [
      <>
        <code>@startupjafari/charts/core</code> exports only the public math API. Engine internals
        such as the chart models (<code>buildPieModel</code>, <code>buildCartesianModel</code>…) and
        layout helpers moved to <code>@startupjafari/charts-core/internal</code>, which has no
        stability promise and may change in any release.
      </>,
      <>
        <code>DURATION</code>, <code>lightTheme</code> and <code>darkTheme</code> are read-only, and
        the unused type <code>Orientation</code> is gone. <code>lightTheme</code> /{' '}
        <code>darkTheme</code> (now <code>lightTokens</code> / <code>darkTokens</code>) and the{' '}
        <code>texts</code> prop of the funnel and treemap are deprecated and keep working in 1.x.
      </>,
      <>
        Cartesian charts (line, area, bar and their stacked, grouped and combo forms) animate the
        view: drag and pinch follow the pointer, the value axis glides to the visible data, ticks
        fade in and out, and a hidden series fades while its stack collapses. The{' '}
        <code>animation</code> prop is unchanged; <code>animation={'{false}'}</code> still turns
        animation off.
      </>,
      <>Scatter charts draw zoom and pan at once; points still morph when the data changes.</>,
      <>
        <code>ChartMessages</code> has two new strings, <code>drilldown</code> and{' '}
        <code>drillLevel</code>. Overrides passed to <code>messages</code> are partial and need no
        change; only an object typed as a complete <code>ChartMessages</code> (a locale of your own)
        must add them.
      </>,
      <>
        New: <Link to="/charts/drill-down">DrillDown</Link> connects any charts into a drill-down.
      </>,
    ],
    entryPoints: 'Entry points',
    importCol: 'Import',
    contentsCol: 'Contents',
    entries: {
      '@startupjafari/charts': (
        <>
          Chart components, primitives, <code>ChartProvider</code>, hooks, <code>createTheme</code>{' '}
          and the formatting helpers.
        </>
      ),
      '@startupjafari/charts/core':
        'The framework-independent math core (scales, ticks, curves, formatting, data utilities…).',
      '@startupjafari/charts/themes': 'Tokens, themes and the stylesheet generator.',
      '@startupjafari/charts/export':
        'SVG/PNG/WebP/CSV export — never in your main bundle unless imported.',
      '@startupjafari/charts/styles.css': 'The stylesheet, for strict Content Security Policies.',
    },
    styles: 'Styles',
    stylesText: (
      <>
        Styles are injected automatically (React 19 <code>&lt;style precedence&gt;</code>,
        deduplicated and SSR-safe). With a strict CSP that forbids inline styles, import the
        stylesheet and turn injection off:
      </>
    ),
    ssr: 'Server rendering and Next.js',
    ssrText: (
      <>
        Charts render on the server at <code>initialWidth</code> (640 px by default) so the HTML is
        meaningful, hydrate without mismatches and then adapt to the measured width. Layout never
        reads the DOM, so server and client compute identical markup.
      </>
    ),
    useClient: (
      <>
        The React components ship with the <code>"use client"</code> directive, so they can be
        imported from Next.js App Router server components.
      </>
    ),
    typescript: 'TypeScript',
    typescriptText: (
      <>
        Types ship with the package. Keys are checked against your data: <code>xKey</code> must be a
        date, number or string field, and series keys must be numeric fields.
      </>
    ),
    notNumeric: "'plan' is not numeric",
    exportTitle: 'Export (optional)',
    exportText: 'Load the export module only when the user asks for a download:',
    next: (
      <>
        Next: <Link to="/quick-start">Quick start</Link>.
      </>
    ),
  },
  ru: {
    lead: 'Один пакет, две peer-зависимости, импортировать CSS не нужно.',
    onNpmTitle: `В npm: ${VERSION}`,
    onNpm:
      'Все пакеты опубликованы в npm в области @startupjafari, с общей версией. Начиная с 1.0 несовместимые изменения публичного API выходят только в новой мажорной версии; все изменения перечислены в журнале изменений.',
    install: 'Установка',
    peers: (
      <>
        <code>react</code> и <code>react-dom</code> версии 18.2 или новее — peer-зависимости. Других
        зависимостей во время выполнения нет.
      </>
    ),
    upgrading: 'Переход с 0.1',
    upgradingLead: (
      <>
        Код, который использует диаграммы, компоненты и документированные функции, после обновления
        продолжит компилироваться и работать. Изменилось несколько редко используемых вещей; каждая
        описана в журнале изменений вместе с переходом. Что вы можете заметить:
      </>
    ),
    upgradingItems: [
      <>
        <code>@startupjafari/charts/core</code> экспортирует только публичный математический API.
        Внутренности движка — модели диаграмм (<code>buildPieModel</code>,{' '}
        <code>buildCartesianModel</code>…) и функции компоновки — переехали в{' '}
        <code>@startupjafari/charts-core/internal</code>: у него нет гарантий стабильности, он может
        измениться в любом выпуске.
      </>,
      <>
        <code>DURATION</code>, <code>lightTheme</code> и <code>darkTheme</code> доступны только для
        чтения, неиспользуемый тип <code>Orientation</code> удалён. <code>lightTheme</code> /{' '}
        <code>darkTheme</code> (теперь <code>lightTokens</code> / <code>darkTokens</code>) и проп{' '}
        <code>texts</code> воронки и древовидной карты устарели и работают во всех версиях 1.x.
      </>,
      <>
        Декартовы диаграммы (линейные, с областями, столбчатые и их накопительные, сгруппированные и
        комбинированные варианты) анимируют область просмотра: перетаскивание и щипок следуют за
        указателем, ось значений плавно подстраивается под видимые данные, деления появляются и
        исчезают плавно, а скрытый ряд гаснет, пока его слой в стопке схлопывается. Проп{' '}
        <code>animation</code> не изменился; <code>animation={'{false}'}</code> по-прежнему
        отключает анимацию.
      </>,
      <>
        Точечные диаграммы рисуют масштабирование и панорамирование сразу; при смене данных точки
        по-прежнему плавно перетекают.
      </>,
      <>
        В <code>ChartMessages</code> две новые строки: <code>drilldown</code> и{' '}
        <code>drillLevel</code>. Переопределения в <code>messages</code> частичные, их менять не
        нужно; добавить строки нужно только в объект, объявленный полным <code>ChartMessages</code>{' '}
        (например, собственную локаль).
      </>,
      <>
        Новое: <Link to="/charts/drill-down">DrillDown</Link> связывает любые диаграммы в
        детализацию.
      </>,
    ],
    entryPoints: 'Точки входа',
    importCol: 'Импорт',
    contentsCol: 'Содержимое',
    entries: {
      '@startupjafari/charts': (
        <>
          Компоненты диаграмм, примитивы, <code>ChartProvider</code>, хуки, <code>createTheme</code>{' '}
          и функции форматирования.
        </>
      ),
      '@startupjafari/charts/core':
        'Математическое ядро, не зависящее от фреймворка (шкалы, деления, кривые, форматирование, работа с данными…).',
      '@startupjafari/charts/themes': 'Токены, темы и генератор таблицы стилей.',
      '@startupjafari/charts/export':
        'Экспорт в SVG/PNG/WebP/CSV — попадает в основной бандл, только если вы его импортируете.',
      '@startupjafari/charts/styles.css':
        'Таблица стилей — для строгих политик Content Security Policy.',
    },
    styles: 'Стили',
    stylesText: (
      <>
        Стили внедряются автоматически (через <code>&lt;style precedence&gt;</code> из React 19, без
        дублирования и безопасно для SSR). Если строгая CSP запрещает встроенные стили, импортируйте
        таблицу стилей и отключите внедрение:
      </>
    ),
    ssr: 'Серверный рендеринг и Next.js',
    ssrText: (
      <>
        На сервере диаграммы рендерятся с шириной <code>initialWidth</code> (по умолчанию 640 px),
        чтобы HTML был содержательным, гидратируются без расхождений и затем подстраиваются под
        измеренную ширину. Раскладка никогда не читает DOM, поэтому сервер и клиент получают
        одинаковую разметку.
      </>
    ),
    useClient: (
      <>
        React-компоненты поставляются с директивой <code>"use client"</code>, поэтому их можно
        импортировать из серверных компонентов Next.js App Router.
      </>
    ),
    typescript: 'TypeScript',
    typescriptText: (
      <>
        Типы поставляются вместе с пакетом. Ключи проверяются по вашим данным: <code>xKey</code>{' '}
        должен быть полем с датой, числом или строкой, а ключи рядов — числовыми полями.
      </>
    ),
    notNumeric: "'plan' — не числовое поле",
    exportTitle: 'Экспорт (необязательно)',
    exportText: 'Загружайте модуль экспорта только тогда, когда пользователь просит скачать файл:',
    next: (
      <>
        Дальше: <Link to="/quick-start">Быстрый старт</Link>.
      </>
    ),
  },
  kk: {
    lead: 'Бір пакет, екі peer тәуелділік, CSS импорттау қажет емес.',
    onNpmTitle: `npm-де: ${VERSION}`,
    onNpm:
      'Барлық пакет npm-де @startupjafari аясында бір нұсқамен жарияланған. 1.0 нұсқасынан бастап жария API-дегі үйлесімсіз өзгерістер тек жаңа негізгі (major) нұсқада шығады; барлық өзгеріс өзгерістер журналында көрсетілген.',
    install: 'Орнату',
    peers: (
      <>
        <code>react</code> және <code>react-dom</code> 18.2 немесе одан жаңа нұсқасы — peer
        тәуелділіктер. Орындалу кезінде басқа тәуелділіктер жоқ.
      </>
    ),
    upgrading: '0.1 нұсқасынан көшу',
    upgradingLead: (
      <>
        Диаграммаларды, компоненттерді және құжатталған функцияларды қолданатын код жаңартудан кейін
        бұрынғыдай компиляцияланып, жұмыс істей береді. Сирек қолданылатын бірнеше нәрсе өзгерді;
        әрқайсысы көшу жолымен бірге өзгерістер журналында сипатталған. Байқауыңыз мүмкін
        өзгерістер:
      </>
    ),
    upgradingItems: [
      <>
        <code>@startupjafari/charts/core</code> тек жария математикалық API-ді экспорттайды.
        Қозғалтқыштың ішкі бөліктері — диаграмма модельдері (<code>buildPieModel</code>,{' '}
        <code>buildCartesianModel</code>…) мен орналасу функциялары —{' '}
        <code>@startupjafari/charts-core/internal</code> ішіне көшті: оның тұрақтылық кепілдігі жоқ,
        ол кез келген шығарылымда өзгеруі мүмкін.
      </>,
      <>
        <code>DURATION</code>, <code>lightTheme</code> және <code>darkTheme</code> енді тек оқуға
        арналған, қолданылмайтын <code>Orientation</code> түрі жойылды. <code>lightTheme</code> /{' '}
        <code>darkTheme</code> (енді <code>lightTokens</code> / <code>darkTokens</code>) және
        воронка мен ағаш картасының <code>texts</code> пропы ескірді, бірақ 1.x нұсқаларында жұмыс
        істей береді.
      </>,
      <>
        Декарттық диаграммалар (сызықтық, аймақтық, бағаналы және олардың жинақталған,
        топтастырылған және аралас түрлері) көріністі анимациялайды: сүйреу мен екі саусақпен
        масштабтау меңзердің соңынан жүреді, мәндер осі көрінетін деректерге біртіндеп бейімделеді,
        бөліктер біртіндеп пайда болып, жоғалады, ал жасырылған қатар оның жинақтағы қабаты
        жиырылғанша біртіндеп өшеді. <code>animation</code> пропы өзгерген жоқ;{' '}
        <code>animation={'{false}'}</code> бұрынғыдай анимацияны өшіреді.
      </>,
      <>
        Нүктелік диаграммалар масштабтау мен жылжытуды бірден салады; деректер өзгергенде нүктелер
        бұрынғыдай біркелкі ауысады.
      </>,
      <>
        <code>ChartMessages</code> ішінде екі жаңа мәтін бар: <code>drilldown</code> және{' '}
        <code>drillLevel</code>. <code>messages</code> арқылы берілетін өзгертулер ішінара, оларды
        өзгерту қажет емес; бұл мәтіндерді тек толық <code>ChartMessages</code> ретінде сипатталған
        объектіге (мысалы, өз локаліңізге) қосу керек.
      </>,
      <>
        Жаңа: <Link to="/charts/drill-down">DrillDown</Link> кез келген диаграммаларды тереңдеп
        қарауға біріктіреді.
      </>,
    ],
    entryPoints: 'Кіру нүктелері',
    importCol: 'Импорт',
    contentsCol: 'Мазмұны',
    entries: {
      '@startupjafari/charts': (
        <>
          Диаграмма компоненттері, примитивтер, <code>ChartProvider</code>, хуктар,{' '}
          <code>createTheme</code> және пішімдеу функциялары.
        </>
      ),
      '@startupjafari/charts/core':
        'Фреймворкке тәуелсіз математикалық ядро (шкалалар, бөліктер, қисықтар, пішімдеу, деректермен жұмыс…).',
      '@startupjafari/charts/themes': 'Токендер, тақырыптар және стильдер кестесінің генераторы.',
      '@startupjafari/charts/export':
        'SVG/PNG/WebP/CSV экспорты — импорттамасаңыз, негізгі бандлға түспейді.',
      '@startupjafari/charts/styles.css': 'Стильдер кестесі — қатаң Content Security Policy үшін.',
    },
    styles: 'Стильдер',
    stylesText: (
      <>
        Стильдер автоматты түрде енгізіледі (React 19-дағы <code>&lt;style precedence&gt;</code>{' '}
        арқылы, қайталанусыз және SSR үшін қауіпсіз). Қатаң CSP кірістірілген стильдерге тыйым
        салса, стильдер кестесін импорттап, енгізуді өшіріңіз:
      </>
    ),
    ssr: 'Серверлік рендеринг және Next.js',
    ssrText: (
      <>
        HTML мазмұнды болуы үшін серверде диаграммалар <code>initialWidth</code> енімен (әдепкі 640
        px) рендерленеді, сәйкессіздіксіз гидратацияланады, содан кейін өлшенген енге бейімделеді.
        Орналасу DOM-ды ешқашан оқымайды, сондықтан сервер мен клиент бірдей белгілеуді есептейді.
      </>
    ),
    useClient: (
      <>
        React компоненттері <code>"use client"</code> директивасымен жеткізіледі, сондықтан оларды
        Next.js App Router-дің серверлік компоненттерінен импорттауға болады.
      </>
    ),
    typescript: 'TypeScript',
    typescriptText: (
      <>
        Типтер пакетпен бірге жеткізіледі. Кілттер деректеріңіз бойынша тексеріледі:{' '}
        <code>xKey</code> күн, сандық немесе мәтіндік өріс болуы керек, ал қатарлардың кілттері —
        сандық өрістер.
      </>
    ),
    notNumeric: "'plan' — сандық өріс емес",
    exportTitle: 'Экспорт (міндетті емес)',
    exportText: 'Экспорт модулін пайдаланушы файлды жүктеп алуды сұрағанда ғана жүктеңіз:',
    next: (
      <>
        Әрі қарай: <Link to="/quick-start">Жылдам бастау</Link>.
      </>
    ),
  },
};

export function Installation() {
  const ui = useT();
  const t = useText(TEXT);
  return (
    <article>
      <PageHeader eyebrow={ui.nav.gettingStarted} title={ui.pages.installation} lead={t.lead} />
      <Callout tone="success" title={t.onNpmTitle}>
        {t.onNpm}
      </Callout>

      <Section id="install" title={t.install}>
        <CodeBlock
          files={[
            { name: 'pnpm', code: 'pnpm add @startupjafari/charts', language: 'bash' },
            { name: 'npm', code: 'npm install @startupjafari/charts', language: 'bash' },
            { name: 'yarn', code: 'yarn add @startupjafari/charts', language: 'bash' },
          ]}
        />
        <p>{t.peers}</p>
      </Section>

      <Section id="upgrading" title={t.upgrading}>
        <p>{t.upgradingLead}</p>
        <ul>
          {t.upgradingItems.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </Section>

      <Section id="entry-points" title={t.entryPoints}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t.importCol}</th>
                <th scope="col">{t.contentsCol}</th>
              </tr>
            </thead>
            <tbody>
              {ENTRY_POINTS.map((entry) => (
                <tr key={entry}>
                  <th scope="row">
                    <code>{entry}</code>
                  </th>
                  <td>{t.entries[entry]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="styles" title={t.styles}>
        <p>{t.stylesText}</p>
        <CodeBlock
          title="main.tsx"
          code={`import '@startupjafari/charts/styles.css';
import { ChartProvider } from '@startupjafari/charts';

root.render(
  <ChartProvider injectStyles={false}>
    <App />
  </ChartProvider>,
);`}
        />
      </Section>

      <Section id="ssr" title={t.ssr}>
        <p>{t.ssrText}</p>
        <p>{t.useClient}</p>
        <CodeBlock
          title="app/page.tsx"
          code={`import { LineChart } from '@startupjafari/charts';

export default async function Page() {
  const data = await getAnalytics();
  return <LineChart data={data} xKey="date" yKey="users" initialWidth={720} />;
}`}
        />
      </Section>

      <Section id="typescript" title={t.typescript}>
        <p>{t.typescriptText}</p>
        <CodeBlock
          code={`type Row = { date: string; users: number; plan: string };

<LineChart<Row> data={rows} xKey="date" yKey="users" />; // ✓
<LineChart<Row> data={rows} xKey="date" yKey="plan" />;  // ✗ ${t.notNumeric}`}
        />
      </Section>

      <Section id="export" title={t.exportTitle}>
        <p>{t.exportText}</p>
        <CodeBlock
          code={`const { exportChart } = await import('@startupjafari/charts/export');
await exportChart(element, { format: 'png', scale: 2, background: 'light', filename: 'growth' });`}
        />
        <p>{t.next}</p>
      </Section>
    </article>
  );
}
