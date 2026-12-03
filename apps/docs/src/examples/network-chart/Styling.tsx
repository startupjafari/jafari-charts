import { NetworkChart } from '@startupjafari/charts';
import { coauthors } from '../data';

/** Node areas follow `value` (papers), link widths the number of joint papers. */
export default function Styling() {
  return (
    <NetworkChart
      nodes={coauthors.nodes}
      links={coauthors.links}
      nodeSize={[4, 18]}
      linkWidth={[1, 5]}
      colors={['#0EA5E9', '#F97316', '#22C55E', '#A855F7']}
      linkDistance={40}
      charge={50}
      labels={false}
      legend={{ position: 'top' }}
      height={420}
    />
  );
}
