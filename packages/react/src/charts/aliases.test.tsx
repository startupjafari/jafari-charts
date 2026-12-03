import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarChart, ColumnChart } from './cartesian/charts';
import { BubbleChart } from './scatter/BubbleChart';
import { ScatterChart } from './scatter/ScatterChart';

const data = [
  { month: 'Jan', a: 3, b: 5, size: 10 },
  { month: 'Feb', a: 4, b: 2, size: 40 },
  { month: 'Mar', a: 6, b: 7, size: 90 },
];

const strip = (html: string) => html.replace(/jc[a-zA-Z0-9]+-/g, 'ID-').replace(/«[^»]*»/g, '');

describe('thin aliases', () => {
  it('ColumnChart renders exactly what a vertical BarChart renders', () => {
    const column = render(
      <ColumnChart
        data={data}
        xKey="month"
        series={[{ key: 'a' }, { key: 'b' }]}
        id="c"
        animation={false}
      />,
    );
    const columnHtml = strip(column.container.innerHTML);
    column.unmount();
    const bar = render(
      <BarChart
        data={data}
        xKey="month"
        series={[{ key: 'a' }, { key: 'b' }]}
        id="c"
        animation={false}
      />,
    );
    expect(columnHtml).toBe(strip(bar.container.innerHTML));
    bar.unmount();
    const stacked = render(
      <ColumnChart
        data={data}
        xKey="month"
        series={[{ key: 'a' }, { key: 'b' }]}
        stacked
        animation={false}
      />,
    );
    const img = screen.getByRole('img');
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Stacked bar chart/);
    stacked.unmount();
  });

  it('BubbleChart is a ScatterChart with sizes', () => {
    const bubble = render(
      <BubbleChart data={data} xKey="a" yKey="b" sizeKey="size" id="b" animation={false} />,
    );
    const img = screen.getByRole('img');
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Bubble chart/);
    const bubbleHtml = strip(bubble.container.innerHTML);
    bubble.unmount();
    const scatter = render(
      <ScatterChart data={data} xKey="a" yKey="b" sizeKey="size" id="b" animation={false} />,
    );
    expect(bubbleHtml).toBe(strip(scatter.container.innerHTML));
  });
});
