import { GeoChart } from '@startupjafari/charts';
import { world } from '../world-110m';

// Growth against the world average (made-up numbers for the demo): a diverging scale.
const growth = world.features.map((f, i) => ({
  id: f.id as string,
  value: Math.round(Math.sin(i * 1.7) * 40) / 10,
}));

/** A diverging scale around 0 on a Mercator map, with a custom no-data colour. */
export default function Styling() {
  return (
    <GeoChart
      features={world}
      data={growth}
      colorScale="diverging"
      buckets={6}
      projection="mercator"
      fit={[
        [-170, -58],
        [180, 78],
      ]}
      emptyColor="#E5E7EB"
      valueFormatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
      legend={{ position: 'top' }}
      height={420}
    />
  );
}
