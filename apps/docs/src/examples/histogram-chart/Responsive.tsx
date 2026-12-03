import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <HistogramChart data={examScores} valueKey="score" height={220} />
    </div>
  );
}
