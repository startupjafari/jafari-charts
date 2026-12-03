import { HistogramChart } from '@startupjafari/charts';
import { examScores } from '../data';

export default function Styling() {
  return (
    <HistogramChart
      data={examScores}
      series={[
        { key: 'score', label: 'First attempt', color: '#8B5CF6' },
        { key: 'retake', label: 'Retake', color: '#06B6D4' },
      ]}
      bins={8}
      stacked
      barRadius={0}
      categoryGap={0}
      grid={false}
      height={240}
    />
  );
}
