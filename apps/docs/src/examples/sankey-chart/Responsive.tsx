import { SankeyChart } from '@startupjafari/charts';
import { budgetFlows } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <SankeyChart data={budgetFlows} height={340} />
    </div>
  );
}
