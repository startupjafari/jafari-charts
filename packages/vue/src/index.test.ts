import { BarChart } from '@startupjafari/charts';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, ref } from 'vue';
import { chartProps, JafariChart } from './index';

const data = [
  { month: 'Jan', v: 10, w: 3 },
  { month: 'Feb', v: 40, w: 5 },
  { month: 'Mar', v: 25, w: 8 },
];

const flush = async () => {
  await nextTick();
  await new Promise((r) => setTimeout(r, 0));
};

describe('chartProps', () => {
  it('camel-cases attributes, keeps class/style on the wrapper and unwraps reactive values', () => {
    const rows = reactive([...data]);
    const props = chartProps(
      { 'x-key': 'month', class: 'card', style: 'color: red', onItemClick: () => {}, data: rows },
      reactive({ yKey: 'v' }),
    );
    expect(Object.keys(props)).toEqual(['xKey', 'onItemClick', 'data', 'yKey']);
    expect(props.data).not.toBe(rows); // the raw array, not the proxy
    expect(props.data).toEqual(data);
  });
});

describe('<JafariChart>', () => {
  it('renders a component chart from attributes and follows prop changes', async () => {
    const title = ref('Sales');
    const width = ref<number | undefined>(500);
    const onClick = vi.fn();
    const Parent = defineComponent({
      setup: () => () =>
        h(JafariChart, {
          type: BarChart,
          data,
          'x-key': 'month',
          'y-key': 'v',
          width: width.value,
          animation: false,
          title: title.value,
          class: 'card',
          onClick, // `@click` in a template: the chart's item click
        }),
    });
    const wrapper = mount(Parent, { attachTo: document.body });
    const root = () => wrapper.element.querySelector('.jc-root') as HTMLElement;
    expect(wrapper.element.classList.contains('jc-vue')).toBe(true);
    expect(wrapper.element.classList.contains('card')).toBe(true);
    expect(root().getAttribute('aria-label')).toBe('Sales');
    expect(wrapper.element.querySelector('svg.jc-surface')?.getAttribute('width')).toBe('500');

    title.value = 'Revenue';
    width.value = 420;
    await nextTick();
    expect(root().getAttribute('aria-label')).toBe('Revenue');
    expect(wrapper.element.querySelector('svg.jc-surface')?.getAttribute('width')).toBe('420');

    // An attribute that is no longer passed falls back to the chart default.
    width.value = undefined;
    await nextTick();
    expect(root()).toBeTruthy();

    // Events reach the React chart as callbacks.
    const surface = wrapper.element.querySelector('svg.jc-surface') as SVGSVGElement;
    surface.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 300, clientY: 150 }));
    expect(onClick).toHaveBeenCalled();

    wrapper.unmount();
    expect(document.querySelector('.jc-root')).toBeNull();
  });

  it('loads a chart type by name, emits ready with the handle and remounts on a new type', async () => {
    const type = ref<'line' | 'bar'>('line');
    const onReady = vi.fn();
    const Parent = defineComponent({
      setup: () => () =>
        h(JafariChart, {
          type: type.value,
          props: { data, xKey: 'month', series: [{ key: 'v' }, { key: 'w' }] },
          width: 500,
          animation: false,
          onReady,
        }),
    });
    const wrapper = mount(Parent, { attachTo: document.body });
    await flush();
    expect(onReady).toHaveBeenCalledTimes(1);
    const handle = onReady.mock.lastCall?.[0] as { props: Record<string, unknown> };
    expect(handle.props.xKey).toBe('month');
    expect(wrapper.element.querySelectorAll('.jc-series')).toHaveLength(2);
    // The exposed accessors.
    const exposed = wrapper.findComponent(JafariChart).vm as unknown as {
      handle: () => unknown;
      element: () => HTMLElement;
    };
    expect(exposed.handle()).toBe(handle);
    expect(exposed.element()).toBe(wrapper.element);

    type.value = 'bar';
    await flush();
    expect(onReady).toHaveBeenCalledTimes(2);
    expect(wrapper.element.querySelectorAll('.jc-root')).toHaveLength(1);
    wrapper.unmount();
  });

  it('emits error for an unknown type', async () => {
    const onError = vi.fn();
    const wrapper = mount(JafariChart, {
      props: { type: 'nope' as 'line' },
      attrs: { onError },
      attachTo: document.body,
    });
    await flush();
    expect(String(onError.mock.lastCall?.[0])).toMatch(/unknown chart type/);
    wrapper.unmount();
  });
});
