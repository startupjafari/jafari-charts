import type { ReactNode } from 'react';
import { useT, useText, type L } from '../i18n';
import { Callout, Section } from '../ui/Callout';
import { CodeBlock } from '../ui/CodeBlock';
import { PageHeader } from '../ui/page-header';

interface PageText {
  lead: string;
  howTitle: string;
  how: ReactNode;
  vanilla: { title: string; body: ReactNode; types: ReactNode };
  vue: { title: string; body: ReactNode; notes: ReactNode };
  svelte: { title: string; body: ReactNode; notes: ReactNode };
  export: { title: string; body: ReactNode };
}

const TEXT: L<PageText> = {
  en: {
    lead: 'Use the charts from plain JavaScript, Vue 3 or Svelte. The adapters mount the same React implementation — there is no second renderer — so React and React DOM are installed next to your framework.',
    howTitle: 'How it works',
    how: (
      <>
        <code>createChart</code> creates a React root in the element you give it and renders the
        chart there; the Vue component and the Svelte action are thin wrappers over it. Every
        feature (interaction, accessibility, themes, plugins, export) is the same as in React. React
        adds about 45 KB gzip to an app that does not already use it.
      </>
    ),
    vanilla: {
      title: 'Vanilla JavaScript',
      body: (
        <p>
          <code>createChart(element, chart, props)</code> returns{' '}
          <code>{'{ update, destroy, ready, props, element }'}</code>. <code>update</code> merges
          new props (a key set to <code>undefined</code> returns to its default) and re-renders at
          once. Pass a chart component to bundle only that chart, or a type name such as{' '}
          <code>'line'</code> to load its chart family on demand (<code>ready</code> resolves when
          it has rendered).
        </p>
      ),
      types: (
        <p>
          Type names: <code>line</code>, <code>area</code>, <code>stacked-area</code>,{' '}
          <code>bar</code>, <code>horizontal-bar</code>, <code>grouped-bar</code>,{' '}
          <code>stacked-bar</code>, <code>combo</code>, <code>sparkline</code>,{' '}
          <code>waterfall</code>, <code>pie</code>, <code>donut</code>, <code>radial-progress</code>
          , <code>gauge</code>, <code>scatter</code>, <code>radar</code>, <code>heatmap</code>,{' '}
          <code>calendar-heatmap</code>, <code>funnel</code>, <code>treemap</code> (
          <code>CHART_TYPES</code>). <code>DrillDown</code> takes a render function and is
          React-only.
        </p>
      ),
    },
    vue: {
      title: 'Vue 3',
      body: (
        <p>
          <code>{'<JafariChart>'}</code> takes the chart as <code>type</code> and its props as
          attributes (kebab-case becomes camelCase) or as one <code>:props</code> object. Chart
          callbacks are listeners: <code>@click</code> is the chart’s <code>onClick</code>.
        </p>
      ),
      notes: (
        <p>
          Replace arrays to update the data (as React expects): in-place mutations are not observed.
          The <code>ready</code> event receives the chart handle.
        </p>
      ),
    },
    svelte: {
      title: 'Svelte',
      body: (
        <p>
          The <code>chart</code> action takes the type and the chart’s props side by side. An action
          is a plain function, so there is no compiler integration: Svelte 3, 4 and 5 work.
        </p>
      ),
      notes: (
        <p>
          New parameters update the chart (removed props return to their defaults); a new{' '}
          <code>type</code> mounts a new chart. <code>onReady</code> receives the handle.
        </p>
      ),
    },
    export: {
      title: 'Export',
      body: (
        <p>
          The export module works on the element the chart is mounted in, whichever framework
          mounted it:
        </p>
      ),
    },
  },
  ru: {
    lead: 'Используйте диаграммы из обычного JavaScript, Vue 3 или Svelte. Адаптеры монтируют ту же реализацию на React — второго рендерера нет, — поэтому React и React DOM устанавливаются рядом с вашим фреймворком.',
    howTitle: 'Как это работает',
    how: (
      <>
        <code>createChart</code> создаёт React-корень в переданном элементе и рисует в нём
        диаграмму; компонент Vue и действие Svelte — тонкие обёртки над ним. Все возможности
        (взаимодействие, доступность, темы, плагины, экспорт) те же, что в React. React добавляет
        около 45 КБ gzip, если приложение его ещё не использует.
      </>
    ),
    vanilla: {
      title: 'Обычный JavaScript',
      body: (
        <p>
          <code>createChart(element, chart, props)</code> возвращает{' '}
          <code>{'{ update, destroy, ready, props, element }'}</code>. <code>update</code>{' '}
          объединяет новые пропсы с текущими (ключ со значением <code>undefined</code> возвращается
          к значению по умолчанию) и сразу перерисовывает. Передайте компонент диаграммы, чтобы в
          бандл попала только она, или имя типа, например <code>'line'</code>, чтобы семейство
          диаграмм загрузилось по требованию (<code>ready</code> завершится после отрисовки).
        </p>
      ),
      types: (
        <p>
          Имена типов: <code>line</code>, <code>area</code>, <code>stacked-area</code>,{' '}
          <code>bar</code>, <code>horizontal-bar</code>, <code>grouped-bar</code>,{' '}
          <code>stacked-bar</code>, <code>combo</code>, <code>sparkline</code>,{' '}
          <code>waterfall</code>, <code>pie</code>, <code>donut</code>, <code>radial-progress</code>
          , <code>gauge</code>, <code>scatter</code>, <code>radar</code>, <code>heatmap</code>,{' '}
          <code>calendar-heatmap</code>, <code>funnel</code>, <code>treemap</code> (
          <code>CHART_TYPES</code>). <code>DrillDown</code> принимает функцию отрисовки и доступен
          только в React.
        </p>
      ),
    },
    vue: {
      title: 'Vue 3',
      body: (
        <p>
          <code>{'<JafariChart>'}</code> принимает диаграмму в <code>type</code>, а её пропсы —
          атрибутами (kebab-case превращается в camelCase) или одним объектом <code>:props</code>.
          Колбэки диаграммы — это слушатели: <code>@click</code> — это <code>onClick</code>{' '}
          диаграммы.
        </p>
      ),
      notes: (
        <p>
          Чтобы обновить данные, заменяйте массивы (как ожидает React): изменения на месте не
          отслеживаются. Событие <code>ready</code> получает объект управления диаграммой.
        </p>
      ),
    },
    svelte: {
      title: 'Svelte',
      body: (
        <p>
          Действие <code>chart</code> принимает тип и пропсы диаграммы рядом. Действие — обычная
          функция, поэтому интеграция с компилятором не нужна: работают Svelte 3, 4 и 5.
        </p>
      ),
      notes: (
        <p>
          Новые параметры обновляют диаграмму (удалённые пропсы возвращаются к значениям по
          умолчанию); новый <code>type</code> монтирует новую диаграмму. <code>onReady</code>{' '}
          получает объект управления.
        </p>
      ),
    },
    export: {
      title: 'Экспорт',
      body: (
        <p>
          Модуль экспорта работает с элементом, в котором смонтирована диаграмма, каким бы
          фреймворком она ни была смонтирована:
        </p>
      ),
    },
  },
  kk: {
    lead: 'Диаграммаларды кәдімгі JavaScript, Vue 3 немесе Svelte ішінен қолданыңыз. Адаптерлер React-тегі сол іске асыруды орнатады — екінші рендерер жоқ, — сондықтан React пен React DOM фреймворкіңіздің жанына орнатылады.',
    howTitle: 'Қалай жұмыс істейді',
    how: (
      <>
        <code>createChart</code> берілген элементте React түбірін жасап, диаграмманы сонда салады;
        Vue компоненті мен Svelte әрекеті — оның үстіндегі жұқа қабықшалар. Барлық мүмкіндік (өзара
        әрекет, қолжетімділік, тақырыптар, плагиндер, экспорт) React-тегідей. Қосымша React
        қолданбаса, ол gzip-те шамамен 45 КБ қосады.
      </>
    ),
    vanilla: {
      title: 'Кәдімгі JavaScript',
      body: (
        <p>
          <code>createChart(element, chart, props)</code>{' '}
          <code>{'{ update, destroy, ready, props, element }'}</code> қайтарады. <code>update</code>{' '}
          жаңа проптарды ағымдағылармен біріктіреді (<code>undefined</code> мәнді кілт әдепкі мәніне
          оралады) және бірден қайта салады. Бандлға тек сол диаграмма кіруі үшін диаграмма
          компонентін беріңіз, ал оның отбасы қажет кезде жүктелуі үшін түр атауын, мысалы{' '}
          <code>'line'</code> беріңіз (салынғаннан кейін <code>ready</code> орындалады).
        </p>
      ),
      types: (
        <p>
          Түр атаулары: <code>line</code>, <code>area</code>, <code>stacked-area</code>,{' '}
          <code>bar</code>, <code>horizontal-bar</code>, <code>grouped-bar</code>,{' '}
          <code>stacked-bar</code>, <code>combo</code>, <code>sparkline</code>,{' '}
          <code>waterfall</code>, <code>pie</code>, <code>donut</code>, <code>radial-progress</code>
          , <code>gauge</code>, <code>scatter</code>, <code>radar</code>, <code>heatmap</code>,{' '}
          <code>calendar-heatmap</code>, <code>funnel</code>, <code>treemap</code> (
          <code>CHART_TYPES</code>). <code>DrillDown</code> салу функциясын қабылдайды және тек
          React-те қолжетімді.
        </p>
      ),
    },
    vue: {
      title: 'Vue 3',
      body: (
        <p>
          <code>{'<JafariChart>'}</code> диаграмманы <code>type</code> арқылы, ал оның проптарын
          атрибуттар (kebab-case camelCase-ке айналады) немесе бір <code>:props</code> нысаны
          ретінде қабылдайды. Диаграмманың кері шақырулары — тыңдаушылар: <code>@click</code> —
          диаграмманың <code>onClick</code>-і.
        </p>
      ),
      notes: (
        <p>
          Деректерді жаңарту үшін массивтерді алмастырыңыз (React күткендей): орнында өзгерту
          бақыланбайды. <code>ready</code> оқиғасы диаграмманы басқару нысанын алады.
        </p>
      ),
    },
    svelte: {
      title: 'Svelte',
      body: (
        <p>
          <code>chart</code> әрекеті түр мен диаграмма проптарын қатар қабылдайды. Әрекет — кәдімгі
          функция, сондықтан компиляторға интеграция қажет емес: Svelte 3, 4 және 5 жұмыс істейді.
        </p>
      ),
      notes: (
        <p>
          Жаңа параметрлер диаграмманы жаңартады (алынып тасталған проптар әдепкі мәндеріне
          оралады); жаңа <code>type</code> жаңа диаграмманы орнатады. <code>onReady</code> басқару
          нысанын алады.
        </p>
      ),
    },
    export: {
      title: 'Экспорт',
      body: (
        <p>
          Экспорт модулі диаграмма орнатылған элементпен жұмыс істейді, оны қай фреймворк орнатса
          да:
        </p>
      ),
    },
  },
};

const VANILLA = `import { createChart } from '@startupjafari/charts/vanilla';
import { LineChart } from '@startupjafari/charts';

const chart = createChart(document.querySelector('#revenue'), LineChart, {
  data: rows,
  xKey: 'month',
  yKey: 'revenue',
  height: 280,
  onClick: (e) => console.log(e.datum),
});

chart.update({ data: nextRows });   // merges props, re-renders synchronously
chart.destroy();                    // unmounts and empties the element

// By name: the chart family is loaded on demand
const donut = createChart(el, 'donut', { data: shares, labelKey: 'name', valueKey: 'value' });
await donut.ready;`;

const VUE = `<script setup>
import { ref } from 'vue';
import { JafariChart } from '@startupjafari/charts-vue';

const rows = ref([
  { month: 'Jan', revenue: 120 },
  { month: 'Feb', revenue: 180 },
]);
const open = (e) => console.log(e.datum);
</script>

<template>
  <JafariChart type="bar" :data="rows" x-key="month" y-key="revenue" :height="280" @click="open" />
</template>`;

const SVELTE = `<script>
  import { chart } from '@startupjafari/charts-svelte';

  let rows = [
    { month: 'Jan', revenue: 120 },
    { month: 'Feb', revenue: 180 },
  ];
</script>

<div use:chart={{ type: 'bar', data: rows, xKey: 'month', yKey: 'revenue', height: 280 }} />`;

const EXPORT = `const { exportChart } = await import('@startupjafari/charts/export');
await exportChart(element, { format: 'pdf', filename: 'revenue', pdf: { title: 'Revenue' } });`;

export function Frameworks() {
  const t = useText(TEXT);
  const ui = useT();
  return (
    <article>
      <PageHeader eyebrow={ui.nav.guides} title={ui.pages.frameworks} lead={t.lead} />
      <Callout tone="info" title={t.howTitle}>
        {t.how}
      </Callout>

      <Section id="vanilla" title={t.vanilla.title}>
        {t.vanilla.body}
        <CodeBlock
          files={[
            {
              name: 'npm',
              language: 'bash',
              code: 'npm install @startupjafari/charts react react-dom',
            },
          ]}
        />
        <CodeBlock code={VANILLA} language="ts" title="main.js" />
        {t.vanilla.types}
      </Section>

      <Section id="vue" title={t.vue.title}>
        {t.vue.body}
        <CodeBlock
          files={[
            {
              name: 'npm',
              language: 'bash',
              code: 'npm install @startupjafari/charts-vue @startupjafari/charts react react-dom',
            },
          ]}
        />
        <CodeBlock code={VUE} language="tsx" title="RevenueChart.vue" />
        {t.vue.notes}
      </Section>

      <Section id="svelte" title={t.svelte.title}>
        {t.svelte.body}
        <CodeBlock
          files={[
            {
              name: 'npm',
              language: 'bash',
              code: 'npm install @startupjafari/charts-svelte @startupjafari/charts react react-dom',
            },
          ]}
        />
        <CodeBlock code={SVELTE} language="tsx" title="RevenueChart.svelte" />
        {t.svelte.notes}
      </Section>

      <Section id="export" title={t.export.title}>
        {t.export.body}
        <CodeBlock code={EXPORT} language="ts" />
      </Section>
    </article>
  );
}
