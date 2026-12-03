import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../data';

export default function Styling() {
  return (
    <CandlestickChart
      data={sharePrice.slice(-40)}
      xKey="date"
      openKey="open"
      highKey="high"
      lowKey="low"
      closeKey="close"
      colors={{ up: '#3B82F6', down: '#F59E0B' }}
      maxBarSize={8}
      grid={{ vertical: true }}
      height={240}
    />
  );
}
