import { buildGeoModel, prepareGeo } from '@startupjafari/charts-core/internal';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GeoChart } from './GeoChart';

/** A 3 × 2 grid of 20° square "countries". */
const features = Array.from({ length: 6 }, (_, i) => {
  const x = -30 + (i % 3) * 20;
  const y = (i < 3 ? 0 : -20) + 0;
  return {
    type: 'Feature',
    id: `C${i}`,
    properties: { name: `Land ${i}` },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [x, y],
          [x + 20, y],
          [x + 20, y + 20],
          [x, y + 20],
          [x, y],
        ],
      ],
    },
  };
});
const data = [
  { id: 'C0', value: 10 },
  { id: 'C1', value: 20 },
  { id: 'Land 2', value: 30 }, // matched by name
  { id: 'C3', value: 40 },
  { id: 'C4', value: 50 },
];
const cities = [
  { lon: -20, lat: 10, name: 'Alpha', value: 100 },
  { lon: 20, lat: -10, name: 'Beta', value: 25 },
];

const frame = () => act(() => new Promise((r) => setTimeout(r, 40)));
const surface = (c: HTMLElement) => c.querySelector('svg.jc-surface') as SVGSVGElement;
const live = (c: HTMLElement) => c.querySelector('[aria-live]')?.textContent;
/** Screen position of a geographic point, fitted as the chart does. */
const at = (lon: number, lat: number) => {
  const prepared = prepareGeo(features, 'equalEarth');
  const m = buildGeoModel({ width: 600, height: 400, prepared });
  const p = prepared.project(lon, lat)!;
  return { clientX: p[0] * m.fit.scale + m.fit.tx, clientY: p[1] * m.fit.scale + m.fit.ty };
};

describe('GeoChart', () => {
  it('colours regions by value with a scale legend and lists them in the data table', () => {
    const { container } = render(
      <GeoChart features={features} data={data} width={600} animation={false} />,
    );
    // One path per colour step plus the "no data" region.
    expect(container.querySelectorAll('.jc-series path').length).toBeGreaterThanOrEqual(5);
    expect(container.querySelector('.jc-scale-legend')?.textContent).toContain('No data');
    const rows = Array.from(container.querySelectorAll('table tbody tr')).map((r) => r.textContent);
    expect(rows).toEqual(['Land 010', 'Land 120', 'Land 230', 'Land 340', 'Land 450', 'Land 5']);
  });

  it('shows region and point tooltips; bubbles sit on top', async () => {
    const onHover = vi.fn();
    const { container } = render(
      <GeoChart
        features={{ type: 'FeatureCollection', features }}
        data={data}
        points={cities}
        width={600}
        animation={false}
        onHover={onHover}
      />,
    );
    fireEvent.pointerMove(surface(container), { ...at(5, 15), pointerType: 'mouse' });
    await frame();
    const tip = container.querySelector('.jc-tooltip') as HTMLElement;
    expect(tip.dataset.visible).toBe('true');
    expect(tip.textContent).toContain('Land 1');
    expect(tip.textContent).toContain('Value20');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'region', id: 'C1', value: 20 }),
    );
    fireEvent.pointerMove(surface(container), { ...at(-20, 10), pointerType: 'mouse' });
    await frame();
    expect(tip.textContent).toContain('Alpha');
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'point', name: 'Alpha', value: 100 }),
    );
    fireEvent.pointerMove(surface(container), { ...at(25, -15), pointerType: 'mouse' });
    await frame();
    expect(tip.textContent).toContain('No data');
  });

  it('navigates regions and points spatially with the keyboard', () => {
    const onClick = vi.fn();
    const { container } = render(
      <GeoChart features={features} data={data} width={600} animation={false} onClick={onClick} />,
    );
    const img = screen.getByRole('img');
    fireEvent.keyDown(img, { key: 'Home' });
    expect(live(container)).toContain('Land 0');
    fireEvent.keyDown(img, { key: 'ArrowRight' });
    expect(live(container)).toContain('Land 1');
    fireEvent.keyDown(img, { key: 'ArrowDown' });
    expect(live(container)).toContain('Land 4');
    fireEvent.keyDown(img, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'region', id: 'C4', datum: { id: 'C4', value: 50 } }),
    );
  });

  it('zooms with Ctrl + wheel and the keyboard, and resets', () => {
    const { container } = render(<GeoChart features={features} width={600} animation={false} />);
    const before = Array.from(container.querySelectorAll('.jc-series path')).map((p) =>
      p.getAttribute('d'),
    );
    const svg = surface(container);
    const e = new WheelEvent('wheel', {
      clientX: 300,
      clientY: 200,
      deltaY: -300,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      svg.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    const zoomed = Array.from(container.querySelectorAll('.jc-series path')).map((p) =>
      p.getAttribute('d'),
    );
    expect(zoomed).not.toEqual(before);
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(screen.queryByRole('button', { name: 'Reset zoom' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('img'), { key: '+' });
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toBeTruthy();
  });

  it('supports every projection, points-only maps and empty input', () => {
    for (const projection of ['equirectangular', 'mercator', 'equalEarth', 'albers'] as const) {
      const { container, unmount } = render(
        <GeoChart features={features} projection={projection} width={600} animation={false} />,
      );
      expect(container.querySelectorAll('.jc-series path').length).toBeGreaterThan(0);
      unmount();
    }
    const pts = render(<GeoChart features={[]} points={cities} width={600} animation={false} />);
    expect(pts.container.querySelectorAll('table tbody tr')).toHaveLength(2);
    pts.unmount();
    render(<GeoChart features={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No data');
  });
});
