import type { ReactNode } from 'react';
import { useT, useText, type L } from '../i18n';
import { Callout, Section } from '../ui/Callout';
import { CodeBlock } from '../ui/CodeBlock';
import { Example } from '../ui/Example';
import { PageHeader } from '../ui/page-header';
import { PropsTable, type PropDef } from '../ui/PropsTable';

const PDF_OPTIONS: PropDef[] = [
  {
    name: 'page',
    type: "'a4' | 'a3' | 'letter' | 'legal' | 'fit' | { width; height }",
    default: "'a4'",
    description: {
      en: 'Paper, `fit` (the page is the chart plus margins) or a custom size in points (1/72 in; 1 px = 0.75 pt).',
      ru: 'Формат бумаги, `fit` (страница — это диаграмма с полями) или свой размер в пунктах (1/72 дюйма; 1 px = 0,75 pt).',
      kk: 'Қағаз пішімі, `fit` (бет — жиектері бар диаграмма) немесе пункттағы өз өлшеміңіз (1/72 дюйм; 1 px = 0,75 pt).',
    },
  },
  {
    name: 'orientation',
    type: "'portrait' | 'landscape' | 'auto'",
    default: "'auto'",
    description: {
      en: '`auto` turns the paper to landscape for a chart wider than tall.',
      ru: '`auto` поворачивает лист горизонтально, если диаграмма шире, чем выше.',
      kk: '`auto` диаграмманың ені биіктігінен үлкен болса, парақты көлденең бұрады.',
    },
  },
  {
    name: 'margin',
    type: 'number | { top; right; bottom; left }',
    default: '36',
    description: {
      en: 'Margins in points (36 pt = half an inch).',
      ru: 'Поля в пунктах (36 pt = полдюйма).',
      kk: 'Пункттағы жиектер (36 pt = жарты дюйм).',
    },
  },
  {
    name: 'title',
    type: 'string',
    description: {
      en: 'Heading above the chart; also the document title in the PDF properties.',
      ru: 'Заголовок над диаграммой; он же название документа в свойствах PDF.',
      kk: 'Диаграмма үстіндегі тақырып; PDF қасиеттеріндегі құжат атауы да осы.',
    },
  },
  {
    name: 'mode',
    type: "'vector' | 'raster'",
    default: "'vector'",
    description: {
      en: '`vector`: sharp shapes and text at any zoom. `raster`: the whole chart as one image at `scale`.',
      ru: '`vector`: чёткие фигуры и текст при любом масштабе. `raster`: вся диаграмма одним изображением с масштабом `scale`.',
      kk: '`vector`: кез келген масштабта анық пішіндер мен мәтін. `raster`: бүкіл диаграмма `scale` масштабындағы бір сурет ретінде.',
    },
  },
  {
    name: 'author',
    type: 'string',
    description: {
      en: 'Author in the PDF properties.',
      ru: 'Автор в свойствах PDF.',
      kk: 'PDF қасиеттеріндегі автор.',
    },
  },
];

interface PageText {
  lead: string;
  formats: { title: string; body: ReactNode; head: [string, string, string]; rows: string[][] };
  usage: { title: string; body: ReactNode; example: string };
  pdf: { title: string; body: ReactNode; noteTitle: string; note: ReactNode };
  json: { title: string; body: ReactNode };
}

const TEXT: L<PageText> = {
  en: {
    lead: 'Charts export to SVG, PNG, WebP, PDF, CSV and JSON. The export module is a separate entry, loaded on demand, with no dependencies.',
    formats: {
      title: 'Formats',
      body: (
        <p>
          <code>exportChart(element, options)</code> downloads the file (unless{' '}
          <code>download: false</code>) and resolves with the blob. Each format also has its own
          function.
        </p>
      ),
      head: ['Format', 'Function', 'What you get'],
      rows: [
        [
          'SVG',
          'chartToSvg, toSvgBlob',
          'A standalone vector file: inline styles, resolved colours, the legend redrawn.',
        ],
        [
          'PNG / WebP',
          'toPngBlob, toWebpBlob',
          'An image at 1–4× the size (scale), any background.',
        ],
        ['PDF', 'chartToPdf, toPdfBlob', 'A vector one-page document: paper size, margins, title.'],
        [
          'CSV',
          'toCsv, toCsvBlob',
          'The source rows: RFC 4180 quoting, a BOM for Excel, formula injection neutralised.',
        ],
        ['JSON', 'toJson, toJsonBlob', 'The source rows with column types and series metadata.'],
      ],
    },
    usage: {
      title: 'Usage',
      body: (
        <p>
          Pass any element inside or around the chart. Import the module when the user asks for a
          file, so it never enlarges your main bundle:
        </p>
      ),
      example: 'Every format from one chart',
    },
    pdf: {
      title: 'PDF',
      body: (
        <p>
          The PDF is written by a small built-in writer (no dependency): the chart’s SVG becomes PDF
          paths, so lines, bars, axes and Latin text stay sharp when zoomed or printed. Text uses
          the PDF standard font Helvetica, which every viewer has, so no font is embedded.
          Canvas-rendered charts embed their bitmap.
        </p>
      ),
      noteTitle: 'Cyrillic and other scripts',
      note: (
        <>
          The standard PDF fonts cover Latin-1 only. Text in other scripts (Russian, Kazakh, CJK…)
          is embedded as a high-resolution image of that text, placed exactly where it was; the
          shapes stay vector. Such text cannot be selected or searched in the PDF.
        </>
      ),
    },
    json: {
      title: 'JSON',
      body: (
        <p>
          <code>toJson(data, options)</code> writes the rows (dates as ISO strings, non-finite
          numbers as <code>null</code>) with the inferred type of every column, the series and
          optional metadata. <code>exportChart</code> reads the series (label, colour, hidden) from
          the chart’s legend and its title from its accessible name unless you pass{' '}
          <code>json.series</code> / <code>json.title</code>.
        </p>
      ),
    },
  },
  ru: {
    lead: 'Диаграммы экспортируются в SVG, PNG, WebP, PDF, CSV и JSON. Модуль экспорта — отдельная точка входа, загружается по требованию и не имеет зависимостей.',
    formats: {
      title: 'Форматы',
      body: (
        <p>
          <code>exportChart(element, options)</code> скачивает файл (если не указано{' '}
          <code>download: false</code>) и возвращает blob. У каждого формата есть и своя функция.
        </p>
      ),
      head: ['Формат', 'Функция', 'Что получится'],
      rows: [
        [
          'SVG',
          'chartToSvg, toSvgBlob',
          'Самостоятельный векторный файл: встроенные стили, вычисленные цвета, перерисованная легенда.',
        ],
        [
          'PNG / WebP',
          'toPngBlob, toWebpBlob',
          'Изображение в 1–4 раза больше (scale), любой фон.',
        ],
        [
          'PDF',
          'chartToPdf, toPdfBlob',
          'Векторный документ на одну страницу: формат бумаги, поля, заголовок.',
        ],
        [
          'CSV',
          'toCsv, toCsvBlob',
          'Исходные строки: кавычки по RFC 4180, BOM для Excel, защита от формул.',
        ],
        ['JSON', 'toJson, toJsonBlob', 'Исходные строки с типами столбцов и метаданными серий.'],
      ],
    },
    usage: {
      title: 'Использование',
      body: (
        <p>
          Передайте любой элемент внутри диаграммы или вокруг неё. Импортируйте модуль, когда
          пользователь запрашивает файл, — тогда он не попадёт в основной бандл:
        </p>
      ),
      example: 'Все форматы одной диаграммы',
    },
    pdf: {
      title: 'PDF',
      body: (
        <p>
          PDF создаётся небольшим встроенным модулем (без зависимостей): SVG диаграммы превращается
          в контуры PDF, поэтому линии, столбцы, оси и латинский текст остаются чёткими при
          увеличении и печати. Текст набран стандартным шрифтом PDF Helvetica, который есть в любой
          программе просмотра, поэтому шрифт не встраивается. Диаграммы на Canvas встраивают своё
          растровое изображение.
        </p>
      ),
      noteTitle: 'Кириллица и другие письменности',
      note: (
        <>
          Стандартные шрифты PDF покрывают только Latin-1. Текст на других письменностях (русский,
          казахский, CJK…) встраивается как изображение высокого разрешения именно в том месте, где
          он был; фигуры остаются векторными. Такой текст нельзя выделить или найти поиском в PDF.
        </>
      ),
    },
    json: {
      title: 'JSON',
      body: (
        <p>
          <code>toJson(data, options)</code> записывает строки (даты — строками ISO, нечисловые
          значения — <code>null</code>) с выведенным типом каждого столбца, сериями и
          необязательными метаданными. <code>exportChart</code> берёт серии (название, цвет, скрыта
          ли) из легенды диаграммы, а заголовок — из её доступного имени, если вы не передали{' '}
          <code>json.series</code> / <code>json.title</code>.
        </p>
      ),
    },
  },
  kk: {
    lead: 'Диаграммалар SVG, PNG, WebP, PDF, CSV және JSON пішімдеріне экспортталады. Экспорт модулі — қажет кезде жүктелетін, тәуелділіксіз бөлек кіру нүктесі.',
    formats: {
      title: 'Пішімдер',
      body: (
        <p>
          <code>exportChart(element, options)</code> файлды жүктеп алады (
          <code>download: false</code> болмаса) және blob қайтарады. Әр пішімнің өз функциясы да
          бар.
        </p>
      ),
      head: ['Пішім', 'Функция', 'Нәтиже'],
      rows: [
        [
          'SVG',
          'chartToSvg, toSvgBlob',
          'Дербес векторлық файл: кірістірілген стильдер, есептелген түстер, қайта салынған шартты белгілер.',
        ],
        ['PNG / WebP', 'toPngBlob, toWebpBlob', '1–4 есе үлкен сурет (scale), кез келген фон.'],
        [
          'PDF',
          'chartToPdf, toPdfBlob',
          'Бір беттік векторлық құжат: қағаз пішімі, жиектер, тақырып.',
        ],
        [
          'CSV',
          'toCsv, toCsvBlob',
          'Бастапқы жолдар: RFC 4180 тырнақшалары, Excel үшін BOM, формулалардан қорғау.',
        ],
        [
          'JSON',
          'toJson, toJsonBlob',
          'Баған түрлері мен серия метадеректері бар бастапқы жолдар.',
        ],
      ],
    },
    usage: {
      title: 'Қолдану',
      body: (
        <p>
          Диаграмманың ішіндегі немесе оны қамтитын кез келген элементті беріңіз. Модульді
          пайдаланушы файл сұраған кезде импорттаңыз — сонда ол негізгі бандлға кірмейді:
        </p>
      ),
      example: 'Бір диаграмманың барлық пішімдері',
    },
    pdf: {
      title: 'PDF',
      body: (
        <p>
          PDF шағын кірістірілген модульмен жазылады (тәуелділіксіз): диаграмманың SVG-і PDF
          контурларына айналады, сондықтан сызықтар, бағандар, осьтер мен латын мәтіні үлкейткенде
          де, басып шығарғанда да анық қалады. Мәтін кез келген қарау бағдарламасында бар PDF
          стандартты Helvetica қарпімен жазылады, сондықтан қаріп кірістірілмейді. Canvas
          диаграммалары өз растрлық суретін кірістіреді.
        </p>
      ),
      noteTitle: 'Кирилл және басқа жазулар',
      note: (
        <>
          Стандартты PDF қаріптері тек Latin-1 жиынын қамтиды. Басқа жазудағы мәтін (орыс, қазақ,
          CJK…) дәл өз орнында жоғары ажыратымдылықты сурет ретінде кірістіріледі; пішіндер
          векторлық күйінде қалады. Мұндай мәтінді PDF ішінде белгілеуге немесе іздеуге болмайды.
        </>
      ),
    },
    json: {
      title: 'JSON',
      body: (
        <p>
          <code>toJson(data, options)</code> жолдарды (күндер — ISO жолдары, сандық емес мәндер —{' '}
          <code>null</code>) әр бағанның анықталған түрімен, сериялармен және қосымша
          метадеректермен жазады. Егер <code>json.series</code> / <code>json.title</code> берілмесе,{' '}
          <code>exportChart</code> серияларды (атауы, түсі, жасырылғаны) диаграмманың шартты
          белгілерінен, ал тақырыпты оның қолжетімді атауынан алады.
        </p>
      ),
    },
  },
};

const USAGE = `const { exportChart } = await import('@startupjafari/charts/export');

// A4 landscape, vector, with a heading
await exportChart(element, { format: 'pdf', filename: 'revenue', pdf: { title: 'Revenue 2025' } });

// Rows + series metadata as JSON
await exportChart(element, { format: 'json', data: rows, json: { meta: { unit: 'USD' } } });

// Or work with the bytes yourself
import { chartToPdf, toJson } from '@startupjafari/charts/export';
const bytes = await chartToPdf(element, { page: 'letter', margin: 48, mode: 'vector' });
const json = toJson(rows, { series: [{ key: 'revenue', label: 'Revenue' }] });`;

const JSON_SHAPE = `{
  "format": "jafari-charts",
  "version": 1,
  "title": "Revenue",
  "exportedAt": "2025-12-03T10:00:00.000Z",
  "columns": [{ "key": "month", "type": "string" }, { "key": "revenue", "type": "number" }],
  "series": [{ "label": "Revenue", "color": "rgb(37, 99, 235)" }],
  "data": [{ "month": "Jan", "revenue": 42 }],
  "meta": { "unit": "USD" }
}`;

export function Export() {
  const t = useText(TEXT);
  const ui = useT();
  return (
    <article>
      <PageHeader eyebrow={ui.nav.guides} title={ui.pages.exporting} lead={t.lead} />

      <Section id="formats" title={t.formats.title}>
        {t.formats.body}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {t.formats.head.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.formats.rows.map(([format, fn, what]) => (
                <tr key={format}>
                  <th scope="row">{format}</th>
                  <td>
                    <code>{fn}</code>
                  </td>
                  <td>{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="usage" title={t.usage.title}>
        {t.usage.body}
        <CodeBlock code={USAGE} language="ts" />
        <Example id="export/Formats" title={t.usage.example} />
      </Section>

      <Section id="pdf" title={t.pdf.title}>
        {t.pdf.body}
        <PropsTable props={PDF_OPTIONS} caption="PdfExportOptions" />
        <Callout tone="info" title={t.pdf.noteTitle}>
          {t.pdf.note}
        </Callout>
      </Section>

      <Section id="json" title={t.json.title}>
        {t.json.body}
        <CodeBlock code={JSON_SHAPE} language="json" title="chart.json" />
      </Section>
    </article>
  );
}
