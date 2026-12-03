import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../data';

/** Two fields on the same bins, as shares so groups of different sizes compare fairly. */
export default function Compare() {
  return (
    <HistogramChart
      data={examScores}
      series={[
        { key: 'score', label: 'First attempt' },
        { key: 'retake', label: 'Retake' },
      ]}
      bins={10}
      normalize="percent"
    />
  );
}
