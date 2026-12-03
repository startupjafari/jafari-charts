import { GeoChart } from '@startupjafari/charts';
import { world } from '../world-110m';

// Natural Earth 1:110m countries (public domain), see world-110m.ts. Bring your own GeoJSON:
// the library ships no map data.
const gdpPerPerson = world.features.map((f) => ({
  id: f.id as string,
  value: f.properties && f.properties.pop > 0 ? (f.properties.gdp * 1e6) / f.properties.pop : null,
}));

/** A choropleth: regions joined to `data` by id and coloured in steps. */
export default function Basic() {
  return (
    <GeoChart
      features={world}
      data={gdpPerPerson}
      thresholds={[2000, 5000, 15000, 40000]}
      valueFormatter={(v) => `$${Math.round(v).toLocaleString('en')}`}
      valueLabel="GDP per person"
      title="GDP per person, 2019"
      height={400}
    />
  );
}
