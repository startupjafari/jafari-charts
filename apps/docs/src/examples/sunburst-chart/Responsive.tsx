import { SunburstChart } from '@startupjafari/charts';
import { enrolment } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <SunburstChart data={enrolment} height={300} />
    </div>
  );
}
