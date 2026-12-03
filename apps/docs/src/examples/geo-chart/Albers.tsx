import { GeoChart } from '@startupjafari/charts';
import { cities } from '../data';
import { world } from '../world-110m';

const centralAsia = ['KAZ', 'UZB', 'KGZ', 'TJK', 'TKM'];

/** Albers equal-area conic, centred on the regions shown; a few cities on top. */
export default function Albers() {
  return (
    <GeoChart
      features={world.features.filter((f) => centralAsia.includes(f.id as string))}
      data={world.features.map((f) => ({ id: f.id as string, value: f.properties?.pop ?? null }))}
      colorScale="sequential"
      buckets={4}
      projection="albers"
      points={cities.filter((c) => c.name === 'Almaty' || c.name === 'Astana')}
      pointSize={10}
      valueFormatter={(v) => `${(v / 1e6).toFixed(1)} M`}
      valueLabel="Population"
      height={360}
    />
  );
}
