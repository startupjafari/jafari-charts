import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../data';

export default function States() {
  return (
    <CandlestickChart
      data={sharePrice.slice(0, 0)}
      xKey="date"
      openKey="open"
      highKey="high"
      lowKey="low"
      closeKey="close"
      emptyMessage="Market closed"
      height={220}
    />
  );
}
