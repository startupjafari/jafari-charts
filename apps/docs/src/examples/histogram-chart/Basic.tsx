import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../data';

/** Raw values in, bins out: Sturges' rule picks the number of bins, widths stay round. */
export default function Basic() {
  return <HistogramChart data={examScores} valueKey="score" title="Exam scores" />;
}
