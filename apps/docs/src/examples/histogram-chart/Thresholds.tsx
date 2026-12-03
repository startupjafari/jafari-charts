import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../data';

/** Explicit edges (grade bands of different widths) with `normalize="density"`, so a wide
 * band is not tall just because it is wide. */
export default function Thresholds() {
  return (
    <HistogramChart
      data={examScores}
      valueKey="score"
      bins={[0, 50, 70, 85, 100]}
      normalize="density"
      binFormatter={(a, b) => `${a}–${b}`}
      height={240}
    />
  );
}
