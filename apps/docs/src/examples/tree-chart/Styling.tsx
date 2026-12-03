import { TreeChart } from '@startupjafari/charts';
import { budgetTree } from '../data';

/** Top-down, with elbow links, a custom colour and larger nodes. */
export default function Styling() {
  return (
    <TreeChart
      data={{ name: 'Budget', children: budgetTree }}
      orientation="vertical"
      link="step"
      color="#0EA5E9"
      nodeRadius={6}
      height={340}
    />
  );
}
