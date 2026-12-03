import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CandlestickChart } from './CandlestickChart';

const prices = [
  { date: '2026-03-02', open: 100, high: 106, low: 98, close: 104, volume: 1200 },
  { date: '2026-03-03', open: 104, high: 105, low: 96, close: 97, volume: 2400 },
  { date: '2026-03-04', open: 97, high: 101, low: 95, close: 97, volume: 600 },
  { date: '2026-03-05', open: 97, high: 110, low: 97, close: 109, volume: 3000 },
];
// The same rows out of order: positions are sorted by date, colours and wicks follow.
const shuffled = [prices[2], prices[0], prices[3], prices[1]] as typeof prices;

/** Inline styles of every data path. */
const paint = (container: HTMLElement) =>
  [...container.querySelectorAll('.jc-series path')].map((p) => p.getAttribute('style')).join(';');

const keys = {
  xKey: 'date',
  openKey: 'open',
  highKey: 'high',
  lowKey: 'low',
  closeKey: 'close',
} as const;

describe('CandlestickChart', () => {
  it('draws bodies, wicks in the up/down colours and an OHLC data table', () => {
    const { container } = render(
      <CandlestickChart data={prices} {...keys} animation={false} title="ACME" />,
    );
    const img = screen.getByRole('img', { name: /ACME/ });
    const description = document.getElementById(img.getAttribute('aria-describedby') ?? '');
    expect(description?.textContent).toMatch(/^Candlestick chart/);
    expect(container.querySelector('table thead')?.textContent).toBe(
      'CategoryOpenHighLowCloseChange',
    );
    const first = container.querySelector('table tbody tr')?.textContent ?? '';
    expect(first).toBe('Mar 2, 202610010698104+4 (+4%)');
    // Up and down colours come from the theme tokens.
    const html = paint(container);
    expect(html).toContain('var(--jc-positive)');
    expect(html).toContain('var(--jc-negative)');
    // No legend for the single price series.
    expect(container.querySelector('.jc-legend')).toBeNull();
  });

  it('includes the wicks in the value axis', () => {
    const { container } = render(
      <CandlestickChart data={prices} {...keys} animation={false} width={600} height={300} />,
    );
    const ticks = [...container.querySelectorAll('.jc-axis text')].map((t) => t.textContent);
    // Lows of 95 and highs of 110 are inside the axis (zero is not forced in).
    const numbers = ticks.map(Number).filter((v) => Number.isFinite(v) && v > 0);
    expect(Math.min(...numbers)).toBeLessThanOrEqual(95);
    expect(Math.max(...numbers)).toBeGreaterThanOrEqual(110);
    expect(ticks).not.toContain('0');
  });

  it('shows open, high, low, close, change and volume in the tooltip', () => {
    const { container } = render(
      <CandlestickChart
        data={prices}
        {...keys}
        volumeKey="volume"
        animation={false}
        activeIndex={1}
      />,
    );
    const tip = (container.querySelector('.jc-tooltip') as HTMLElement).textContent ?? '';
    expect(tip).toContain('Open104');
    expect(tip).toContain('High105');
    expect(tip).toContain('Low96');
    expect(tip).toContain('Close97');
    expect(tip).toContain('Change-7 (-6.7%)');
    expect(tip).toContain('Volume2.4K');
  });

  it('sorts unsorted rows by date and reports the original row in events', () => {
    const onClick = vi.fn();
    const { container } = render(
      <CandlestickChart data={shuffled} {...keys} animation={false} onClick={onClick} />,
    );
    const rows = [...container.querySelectorAll('table tbody tr')].map((r) => r.textContent);
    expect(rows[0]).toBe('Mar 2, 202610010698104+4 (+4%)');
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({
        index: 1,
        datum: prices[0],
        open: 100,
        high: 106,
        low: 98,
        close: 104,
        value: 104,
        volume: null,
      }),
    );
  });

  it('draws volume bars along the bottom of the plot', () => {
    const without = render(<CandlestickChart data={prices} {...keys} animation={false} />);
    const plain = without.container.querySelectorAll('.jc-series path').length;
    without.unmount();
    const { container } = render(
      <CandlestickChart data={prices} {...keys} volumeKey="volume" animation={false} />,
    );
    expect(container.querySelectorAll('.jc-series path').length).toBeGreaterThan(plain);
    expect(paint(container)).toContain('fill-opacity: 0.28');
  });

  it('accepts custom colours', () => {
    const { container } = render(
      <CandlestickChart
        data={prices}
        {...keys}
        colors={{ up: '#0a0', down: '#a00' }}
        animation={false}
      />,
    );
    const html = paint(container);
    expect(html).toMatch(/#0a0|rgb\(0, 170, 0\)/);
    expect(html).toMatch(/#a00|rgb\(170, 0, 0\)/);
  });
});
