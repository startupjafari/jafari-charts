import { SunburstChart } from '@startupjafari/charts';
import { budgetTree } from '../data';

export default function Styling() {
  return (
    <SunburstChart
      data={budgetTree}
      colors={['#0EA5E9', '#F97316', '#22C55E', '#A855F7']}
      hole={0.45}
      gap={3}
      cornerRadius={6}
      legend={{ position: 'top' }}
      valueFormatter={(v) => `${v} M ₸`}
      height={340}
    />
  );
}
