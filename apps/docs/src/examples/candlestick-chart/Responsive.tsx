import { CandlestickChart } from '@startupjafari/charts';
import { sharePrice } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <CandlestickChart
        data={sharePrice.slice(-20)}
        xKey="date"
        openKey="open"
        highKey="high"
        lowKey="low"
        closeKey="close"
        height={220}
      />
    </div>
  );
}
