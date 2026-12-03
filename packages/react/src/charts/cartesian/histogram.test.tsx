import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HistogramChart } from './HistogramChart';

const scores = [12, 18, 21, 25, 27, 33, 35, 36, 38, 41, 44, 47, 52, 58, 71].map((score, i) => ({
  student: `S${i + 1}`,
  score,
  retake: score + 10,
}));

const bars = (container: HTMLElement) =>
  container.querySelectorAll('.jc-static .jc-series[data-jc-series="0"] path');

describe('HistogramChart', () => {
  it('bins raw values with explicit thresholds and lists the bins in the data table', () => {
    const { container } = render(
      <HistogramChart
        data={scores}
        valueKey="score"
        bins={[0, 20, 40, 60, 80]}
        animation={false}
        title="Scores"
      />,
    );
    const img = screen.getByRole('img', { name: /Scores/ });
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Histogram with 1 series and 4 data points/);
    expect(container.querySelector('table thead')?.textContent).toBe('RangeCount');
    const rows = [...container.querySelectorAll('table tbody tr')].map((r) => r.textContent);
    expect(rows).toEqual(['0–202', '20–407', '40–605', '60–801']);
    expect(bars(container).length).toBeGreaterThan(0);
  });

  it('uses a rule by default and Freedman–Diaconis on request', () => {
    const sturges = render(<HistogramChart data={scores} valueKey="score" animation={false} />);
    // 15 values → Sturges: 5 bins, rounded to nice widths.
    const n = sturges.container.querySelectorAll('table tbody tr').length;
    expect(n).toBeGreaterThanOrEqual(4);
    expect(n).toBeLessThanOrEqual(8);
    sturges.unmount();
    const fd = render(
      <HistogramChart data={scores} valueKey="score" bins="freedman-diaconis" animation={false} />,
    );
    expect(fd.container.querySelectorAll('table tbody tr').length).toBeGreaterThan(0);
  });

  it('bins plain numbers and normalises to percentages with counts in the tooltip footer', () => {
    const { container } = render(
      <HistogramChart
        data={[1, 2, 2, 3, 8]}
        bins={[0, 5, 10]}
        normalize="percent"
        animation={false}
        activeIndex={0}
      />,
    );
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.textContent).toContain('0–5');
    expect(tip.textContent).toContain('80%');
    expect(tip.textContent).toContain('Count: 4');
  });

  it('bins several series on shared bins, with a legend, and stacks them on request', () => {
    const grouped = render(
      <HistogramChart
        data={scores}
        series={[
          { key: 'score', label: 'First try' },
          { key: 'retake', label: 'Retake' },
        ]}
        bins={[0, 25, 50, 75, 100]}
        animation={false}
      />,
    );
    expect(screen.getByRole('button', { name: /^First try/ })).toBeTruthy();
    expect(grouped.container.querySelector('table thead')?.textContent).toBe(
      'RangeFirst tryRetake',
    );
    grouped.unmount();
    const stacked = render(
      <HistogramChart
        data={scores}
        series={[{ key: 'score' }, { key: 'retake' }]}
        bins={[0, 50, 100]}
        stacked
        animation={false}
        activeIndex={0}
      />,
    );
    expect((stacked.container.querySelector('.jc-tooltip') as HTMLElement).textContent).toContain(
      'Total',
    );
  });

  it('reports the bin on click and keyboard Enter', () => {
    const onClick = vi.fn();
    render(
      <HistogramChart
        data={scores}
        valueKey="score"
        bins={[0, 20, 40, 60, 80]}
        animation={false}
        onClick={onClick}
      />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({
        bin: expect.objectContaining({ index: 1, x0: 20, x1: 40, label: '20–40' }),
        value: null,
      }),
    );
    const bin = onClick.mock.calls[0]?.[0].bin;
    expect(bin.counts).toEqual({ score: 7 });
  });

  it('shows the empty state without values', () => {
    render(<HistogramChart data={[] as number[]} animation={false} />);
    expect(screen.getByText('No data')).toBeTruthy();
  });

  it('formats bins and localises texts', () => {
    const { container } = render(
      <HistogramChart
        data={scores}
        valueKey="score"
        bins={[0, 50, 100]}
        binFormatter={(a, b) => `${a} to ${b}`}
        locale="ru"
        animation={false}
      />,
    );
    expect(container.querySelector('table thead')?.textContent).toBe('ИнтервалКоличество');
    expect(container.querySelector('table tbody tr')?.textContent).toBe('0 to 5012');
  });
});
