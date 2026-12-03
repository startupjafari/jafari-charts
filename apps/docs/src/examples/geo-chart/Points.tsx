import { GeoChart } from '@startupjafari/charts';
import { cities } from '../data';
import { world } from '../world-110m';

/** A base map with bubbles: areas proportional to `value`. */
export default function Points() {
  return (
    <GeoChart
      features={world}
      points={cities}
      pointSize={[4, 34]}
      valueFormatter={(v) => `${v} M`}
      valueLabel="Population"
      projection="equirectangular"
      height={380}
    />
  );
}
