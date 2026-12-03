import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../data';

/** `volumeKey` adds volume bars along the bottom, coloured like their candle. */
export default function Volume() {
  return (
    <CandlestickChart
      data={sharePrice}
      xKey="date"
      openKey="open"
      highKey="high"
      lowKey="low"
      closeKey="close"
      volumeKey="volume"
      height={300}
    />
  );
}
