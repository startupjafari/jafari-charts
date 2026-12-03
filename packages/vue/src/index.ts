/**
 * @startupjafari/charts-vue — a Vue 3 component for Jafari Charts.
 *
 * It mounts the React implementation of the charts through `createChart` from
 * `@startupjafari/charts/vanilla`: there is no second renderer, and React and React DOM must
 * be installed next to Vue.
 *
 * ```vue
 * <JafariChart type="line" :data="rows" x-key="month" y-key="revenue" @click="open" />
 * ```
 */
import {
  createChart,
  isChartType,
  type ChartHandle,
  type ChartType,
} from '@startupjafari/charts/vanilla';
import type { ComponentType } from 'react';
import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  toRaw,
  watch,
  type PropType,
} from 'vue';

export type { ChartHandle, ChartType, ChartTypeProps } from '@startupjafari/charts/vanilla';

/** A React chart component (`LineChart`, …) or a chart type name (`'line'`, …). */
export type JafariChartType = ChartType | ComponentType<never>;

const camelize = (key: string) => key.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

/**
 * Chart props from the component's attributes and `props` object: kebab-case names are
 * camel-cased (`x-key` → `xKey`, `@item-click` → `onItemClick`); `class` and `style` stay on
 * the wrapper element. Reactive values are unwrapped so React sees plain data.
 */
export function chartProps(
  attrs: Record<string, unknown>,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class' || key === 'style') continue;
    out[camelize(key)] = toRaw(value);
  }
  if (extra) for (const [key, value] of Object.entries(toRaw(extra))) out[key] = toRaw(value);
  return out;
}

/**
 * `<JafariChart>`: renders a Jafari Charts chart. Pass the chart as `type` (a name such as
 * `"line"`, loaded on demand, or an imported component such as `LineChart`) and its props
 * as attributes or as one `props` object. Replace arrays to update the data (in-place
 * mutations are not observed). The `ready` event receives the chart handle;
 * `ref.handle()` returns it too (for `exportChart(ref.element(), …)` use the element).
 */
export const JafariChart = defineComponent({
  name: 'JafariChart',
  inheritAttrs: false,
  props: {
    /** Chart type name (`'line'`, `'donut'`…) or a chart component. */
    type: {
      type: [String, Object, Function] as PropType<JafariChartType>,
      required: true,
    },
    /** Chart props as one object (merged over the attributes). */
    props: { type: Object as PropType<Record<string, unknown>>, default: undefined },
  },
  emits: {
    ready: (_handle: ChartHandle) => true,
    error: (_error: unknown) => true,
  },
  setup(props, { attrs, emit, expose }) {
    const el = ref<HTMLElement | null>(null);
    const handle = shallowRef<ChartHandle | null>(null);
    let keys = new Set<string>();

    const current = () => chartProps(attrs, props.props);
    const mount = () => {
      if (!el.value) return;
      const type = props.type;
      const initial = current();
      keys = new Set(Object.keys(initial));
      const mounted = (
        isChartType(type)
          ? createChart(el.value, type, initial as never)
          : createChart(el.value, type as ComponentType<object>, initial)
      ) as ChartHandle;
      handle.value = mounted;
      mounted.ready.then(
        () => {
          if (handle.value === mounted) emit('ready', mounted);
        },
        (error: unknown) => emit('error', error),
      );
    };
    const sync = () => {
      const chart = handle.value;
      if (!chart) return;
      const next = current();
      // Attributes that disappeared go back to the chart's defaults.
      for (const key of keys) if (!(key in next)) next[key] = undefined;
      keys = new Set(Object.keys(next).filter((k) => next[k] !== undefined));
      chart.update(next);
    };

    onMounted(mount);
    onUpdated(sync);
    watch(
      () => props.type,
      () => {
        handle.value?.destroy();
        handle.value = null;
        mount();
      },
    );
    onBeforeUnmount(() => {
      handle.value?.destroy();
      handle.value = null;
    });
    expose({ handle: () => handle.value, element: () => el.value });

    return () => h('div', { ref: el, class: ['jc-vue', attrs.class], style: attrs.style });
  },
});

export default JafariChart;
