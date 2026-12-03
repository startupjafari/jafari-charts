import { GeoChart } from '@startupjafari/charts';
import { cities } from '../data';
import { world } from '../world-110m';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <GeoChart features={world} points={cities} height={220} />
    </div>
  );
}
