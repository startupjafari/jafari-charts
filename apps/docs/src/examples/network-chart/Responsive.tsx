import { NetworkChart } from '@startupjafari/charts';
import { coauthors } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <NetworkChart nodes={coauthors.nodes} links={coauthors.links} labels={false} height={320} />
    </div>
  );
}
