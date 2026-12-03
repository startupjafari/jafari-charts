import { GeoChart } from '@startupjafari/charts';
import { useState } from 'react';
import { world } from '../world-110m';

const population = world.features.map((f) => ({
  id: f.id as string,
  value: f.properties?.pop ?? null,
}));

/** A plain wheel zooms here; drag pans the zoomed map; click reports the region. */
export default function Interaction() {
  const [picked, setPicked] = useState('');
  return (
    <>
      <GeoChart
        features={world}
        data={population}
        buckets={6}
        zoom={{ wheel: true }}
        valueFormatter={(v) => `${(v / 1e6).toFixed(1)} M`}
        valueLabel="Population"
        onClick={(e) => setPicked(`${e.name}: ${e.value === null ? 'no data' : e.value}`)}
        height={380}
      />
      <output className="demo-output">{picked || 'Click a country'}</output>
    </>
  );
}
