import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../data';

/** Rising candles use the theme's positive colour, falling ones the negative colour. */
export default function Basic() {
  return (
    <CandlestickChart
      data={sharePrice.slice(-30)}
      xKey="date"
      openKey="open"
      highKey="high"
      lowKey="low"
      closeKey="close"
      valueFormatter={(v) => `$${v.toFixed(2)}`}
      title="Share price, last 30 trading days"
    />
  );
}
