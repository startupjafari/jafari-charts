import { GeoChart } from '@startupjafari/charts';
import { world } from '../../examples/world-110m';
import { ZOOM_KEYS } from '../keyboard';
import { baseGroup } from '../props';
import type { ChartDoc } from '../types';

const population = world.features.map((f) => ({
  id: f.id as string,
  value: f.properties?.pop ?? null,
}));

export const geoChart: ChartDoc = {
  slug: 'geo-chart',
  component: 'GeoChart',
  title: { en: 'Geo chart', ru: 'Географическая карта', kk: 'Географиялық карта' },
  group: 'Professional',
  summary: {
    en: 'Regions of your GeoJSON coloured by value (choropleth), with an optional layer of points or bubbles.',
    ru: 'Регионы из вашего GeoJSON, окрашенные по значению (хороплет), и необязательный слой точек или пузырьков.',
    kk: 'Сіздің GeoJSON-дағы өңірлер мәні бойынша боялады (хороплет), қосымша нүктелер немесе көпіршіктер қабаты бар.',
  },
  description: {
    en: (
      <>
        <p>
          Bring your own map: pass a GeoJSON <code>FeatureCollection</code> (or a list of features)
          with Polygon or MultiPolygon geometries; the library ships no map data. Rows of{' '}
          <code>data</code> are joined to features by <code>id</code> (the feature's <code>id</code>
          , else <code>properties.id</code>, <code>iso_a3</code> or <code>name</code>; names match
          too) and coloured in steps, like the heatmap.
        </p>
        <p>
          Projections are computed in the core and fitted to the data (or to <code>fit</code>):{' '}
          <code>equalEarth</code> (equal-area world map, the default), <code>equirectangular</code>,{' '}
          <code>mercator</code> and <code>albers</code> (equal-area conic, centred on the data).
          Rings crossing the antimeridian are cut, holes and islands are kept. Points take{' '}
          <code>lon</code>, <code>lat</code> and an optional <code>value</code> for bubble areas.
          The maps on this page use Natural Earth 1:110m countries (public domain).
        </p>
      </>
    ),
    ru: (
      <>
        <p>
          Карта — ваша: передайте GeoJSON <code>FeatureCollection</code> (или список объектов) с
          геометриями Polygon или MultiPolygon; библиотека не содержит картографических данных.
          Строки <code>data</code> сопоставляются с объектами по <code>id</code> (<code>id</code>{' '}
          объекта, иначе <code>properties.id</code>, <code>iso_a3</code> или <code>name</code>;
          совпадение по имени тоже засчитывается) и окрашиваются ступенями, как в тепловой карте.
        </p>
        <p>
          Проекции считаются в ядре и вписываются в данные (или в <code>fit</code>):{' '}
          <code>equalEarth</code> (равновеликая карта мира, по умолчанию),{' '}
          <code>equirectangular</code>, <code>mercator</code> и <code>albers</code> (равновеликая
          коническая, с центром на данных). Контуры, пересекающие антимеридиан, разрезаются; дыры и
          острова сохраняются. Точкам нужны <code>lon</code>, <code>lat</code> и необязательное{' '}
          <code>value</code> для площади пузырька. Карты на этой странице построены по странам
          Natural Earth 1:110m (общественное достояние).
        </p>
      </>
    ),
    kk: (
      <>
        <p>
          Картаны өзіңіз беріңіз: Polygon немесе MultiPolygon геометриялары бар GeoJSON{' '}
          <code>FeatureCollection</code> (немесе объектілер тізімі); кітапханада карта деректері
          жоқ. <code>data</code> жолдары объектілерге <code>id</code> бойынша сәйкестендіріледі
          (объектінің <code>id</code> өрісі, болмаса <code>properties.id</code>, <code>iso_a3</code>{' '}
          немесе <code>name</code>; атау бойынша сәйкестік те есептеледі) және жылу картасындағыдай
          сатылармен боялады.
        </p>
        <p>
          Проекциялар ядрода есептеліп, деректерге (немесе <code>fit</code> аймағына) сыйғызылады:{' '}
          <code>equalEarth</code> (тең аудандық әлем картасы, әдепкі), <code>equirectangular</code>,{' '}
          <code>mercator</code> және <code>albers</code> (деректердің ортасына бағытталған тең
          аудандық конустық). Антимеридианды қиятын контурлар кесіледі; тесіктер мен аралдар
          сақталады. Нүктелерге <code>lon</code>, <code>lat</code> және көпіршік ауданы үшін
          міндетті емес <code>value</code> керек. Бұл беттегі карталар Natural Earth 1:110m елдері
          бойынша салынған (қоғамдық игілік).
        </p>
      </>
    ),
  },
  thumbnail: () => (
    <GeoChart
      features={world}
      data={population}
      height={120}
      legend={false}
      tooltip={false}
      zoom={false}
      animation={false}
      accessibilityTable={false}
    />
  ),
  sections: {
    usage: [
      {
        id: 'geo-chart/Basic',
        title: { en: 'Choropleth', ru: 'Хороплет', kk: 'Хороплет' },
      },
      {
        id: 'geo-chart/Points',
        title: { en: 'Points and bubbles', ru: 'Точки и пузырьки', kk: 'Нүктелер мен көпіршіктер' },
      },
      {
        id: 'geo-chart/Albers',
        title: {
          en: 'A region in the Albers projection',
          ru: 'Регион в проекции Альберса',
          kk: 'Альберс проекциясындағы өңір',
        },
      },
    ],
    styling: [
      {
        id: 'geo-chart/Styling',
        title: {
          en: 'Diverging scale, Mercator and a fitted area',
          ru: 'Расходящаяся шкала, Меркатор и заданная область',
          kk: 'Екі бағытты шкала, Меркатор және берілген аймақ',
        },
      },
    ],
    interaction: [
      {
        id: 'geo-chart/Interaction',
        title: {
          en: 'Wheel zoom, pan and click',
          ru: 'Масштабирование колесом, панорамирование и нажатие',
          kk: 'Дөңгелекпен масштабтау, жылжыту және басу',
        },
      },
    ],
    responsive: [
      {
        id: 'geo-chart/Responsive',
        title: { en: 'Narrow container', ru: 'Узкий контейнер', kk: 'Тар контейнер' },
        width: 320,
      },
    ],
    empty: [
      {
        id: 'geo-chart/States',
        title: { en: 'Empty state', ru: 'Нет данных', kk: 'Деректер жоқ' },
      },
    ],
  },
  keyboard: [
    [
      '← → ↑ ↓',
      {
        en: 'Nearest region or point in that direction',
        ru: 'Ближайший регион или точка в этом направлении',
        kk: 'Сол бағыттағы ең жақын өңір немесе нүкте',
      },
    ],
    [
      'Home End',
      {
        en: 'First / last region or point',
        ru: 'Первый / последний регион или точка',
        kk: 'Бірінші / соңғы өңір немесе нүкте',
      },
    ],
    [
      'Enter',
      {
        en: 'Click the active item (onClick)',
        ru: 'Нажатие на активный элемент (onClick)',
        kk: 'Белсенді элементті басу (onClick)',
      },
    ],
    ...ZOOM_KEYS,
    [
      'Shift + ← → ↑ ↓',
      {
        en: 'Pan a zoomed map',
        ru: 'Панорамировать увеличенную карту',
        kk: 'Үлкейтілген картаны жылжыту',
      },
    ],
    [
      'Esc',
      {
        en: 'Clear the active item',
        ru: 'Сбросить активный элемент',
        kk: 'Белсенді элементті алып тастау',
      },
    ],
  ],
  props: [
    {
      title: { en: 'GeoChart props', ru: 'Пропсы GeoChart', kk: 'GeoChart пропстары' },
      props: [
        {
          name: 'features',
          type: 'GeoFeatureCollection | readonly GeoFeature[]',
          required: true,
          description: {
            en: 'Regions (GeoJSON, `[longitude, latitude]` positions). Bring your own: no map data is bundled.',
            ru: 'Регионы (GeoJSON, координаты `[долгота, широта]`). Карта ваша: данные карт в пакет не входят.',
            kk: 'Өңірлер (GeoJSON, `[бойлық, ендік]` координаттары). Картаны өзіңіз беріңіз: пакетте карта деректері жоқ.',
          },
        },
        {
          name: 'data / idKey / valueKey',
          type: "readonly T[] / keyof T = 'id' / keyof T = 'value'",
          description: {
            en: 'Values of the regions, joined by id (or name).',
            ru: 'Значения регионов, сопоставляемые по id (или имени).',
            kk: 'Өңірлердің id (немесе атау) бойынша сәйкестендірілетін мәндері.',
          },
        },
        {
          name: 'featureId / featureName',
          type: '(feature, index) => string',
          description: {
            en: 'Id and display name of a feature (defaults read `id` and common properties).',
            ru: 'Идентификатор и отображаемое имя объекта (по умолчанию — `id` и распространённые свойства).',
            kk: 'Объектінің идентификаторы мен көрсетілетін атауы (әдепкіде — `id` және жиі қолданылатын қасиеттер).',
          },
        },
        {
          name: 'projection',
          type: "'equalEarth' | 'equirectangular' | 'mercator' | 'albers'",
          default: "'equalEarth'",
          description: {
            en: 'Map projection, fitted to the features.',
            ru: 'Картографическая проекция, вписанная в объекты.',
            kk: 'Объектілерге сыйғызылған карта проекциясы.',
          },
        },
        {
          name: 'rotate / parallels',
          type: 'number / [number, number]',
          description: {
            en: 'Central meridian, degrees; standard parallels of `albers` (default: from the data).',
            ru: 'Центральный меридиан в градусах; стандартные параллели `albers` (по умолчанию — по данным).',
            kk: 'Орталық меридиан, градус; `albers` стандартты параллельдері (әдепкіде — деректер бойынша).',
          },
        },
        {
          name: 'fit',
          type: '[[west, south], [east, north]]',
          description: {
            en: 'Fit this area instead of every feature.',
            ru: 'Вписать эту область вместо всех объектов.',
            kk: 'Барлық объектінің орнына осы аймақты сыйғызу.',
          },
        },
        {
          name: 'colorScale / buckets / thresholds / domain / midpoint',
          type: "'sequential' | 'diverging' / number / number[] / [min, max] / number",
          default: "'sequential' / 5",
          description: {
            en: 'Colour steps, as in `HeatmapChart`.',
            ru: 'Цветовые ступени, как в `HeatmapChart`.',
            kk: 'Түс сатылары, `HeatmapChart` сияқты.',
          },
        },
        {
          name: 'color / negativeColor / positiveColor / colors / emptyColor',
          type: 'string / readonly string[]',
          description: {
            en: 'Hues of the scale, an explicit ramp, and the fill of regions without data.',
            ru: 'Оттенки шкалы, явная палитра и заливка регионов без данных.',
            kk: 'Шкала реңктері, нақты палитра және деректері жоқ өңірлердің бояуы.',
          },
        },
        {
          name: 'points',
          type: 'readonly { lon; lat; name?; value? }[]',
          description: {
            en: 'Points or bubbles over the regions.',
            ru: 'Точки или пузырьки поверх регионов.',
            kk: 'Өңірлердің үстіндегі нүктелер немесе көпіршіктер.',
          },
        },
        {
          name: 'pointSize / pointColor',
          type: 'number | [min, max] / string',
          default: '8 / [6, 36]',
          description: {
            en: 'Point diameter, px, or a range for bubble areas by `value`; point colour.',
            ru: 'Диаметр точки в px или диапазон площади пузырьков по `value`; цвет точек.',
            kk: 'Нүкте диаметрі, px, немесе `value` бойынша көпіршік ауданының ауқымы; нүкте түсі.',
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
          name: 'valueFormatter / valueLabel',
          type: '(value: number) => string / string',
          description: {
            en: 'Formats values; name of the value in tooltips.',
            ru: 'Форматирует значения; название значения в подсказках.',
            kk: 'Мәндерді пішімдейді; қалқымалы кеңестердегі мән атауы.',
          },
        },
        {
          name: 'tooltip / legend',
          type: 'boolean | TooltipOptions / boolean | LegendOptions',
          default: 'true',
          description: {
            en: 'Tooltip of the region or point; colour-scale legend (with region values).',
            ru: 'Подсказка региона или точки; легенда цветовой шкалы (при значениях регионов).',
            kk: 'Өңірдің немесе нүктенің қалқымалы кеңесі; түс шкаласының шартты белгілері (өңір мәндері болса).',
          },
        },
        {
          name: 'onHover / onClick',
          type: '(event: GeoItemEvent) => void',
          description: {
            en: 'Event with `type` (`region` or `point`), `id`, `name`, `value`, `feature`, `datum`.',
            ru: 'Событие с полями `type` (`region` или `point`), `id`, `name`, `value`, `feature`, `datum`.',
            kk: '`type` (`region` немесе `point`), `id`, `name`, `value`, `feature`, `datum` өрістері бар оқиға.',
          },
        },
      ],
    },
    baseGroup,
  ],
};
