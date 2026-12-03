import { TreeChart } from '@startupjafari/charts';
import { enrolment } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <TreeChart
        data={{ name: 'University', children: enrolment }}
        orientation="vertical"
        defaultCollapsedDepth={2}
        height={320}
      />
    </div>
  );
}
