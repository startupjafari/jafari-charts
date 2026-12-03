import { SankeyChart } from '@startupjafari/charts';
import { budgetFlows } from '../data';

/** One row per flow: `source`, `target` and `value`. Nodes are read from the flows. */
export default function Basic() {
  return (
    <SankeyChart
      data={budgetFlows}
      valueFormatter={(v) => `${v} M ₸`}
      title="University budget: sources and spending"
      height={380}
    />
  );
}
