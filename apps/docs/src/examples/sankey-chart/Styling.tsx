import { SankeyChart } from '@startupjafari/charts';
import { budgetFlows } from '../data';

/** Top-to-bottom flows, gradient bands, thicker nodes and custom node colours. */
export default function Styling() {
  return (
    <SankeyChart
      data={budgetFlows}
      orientation="vertical"
      linkColor="gradient"
      linkOpacity={0.5}
      nodeWidth={16}
      nodePadding={14}
      nodes={[
        { id: 'Tuition', color: '#0EA5E9' },
        { id: 'State grants', color: '#22C55E' },
        { id: 'Research grants', color: '#A855F7' },
        { id: 'Endowment', color: '#F97316' },
      ]}
      height={460}
    />
  );
}
