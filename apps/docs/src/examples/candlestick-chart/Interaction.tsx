import { CandlestickChart } from '@startupjafari/charts';
import { useState } from 'react';
import { sharePrice } from '../data';

/** Ctrl/⌘ + wheel, pinch or + / − zooms into a window of days; drag pans it. */
export default function Interaction() {
  const [text, setText] = useState('Click a candle');
  return (
    <>
      <CandlestickChart
        data={sharePrice}
        xKey="date"
        openKey="open"
        highKey="high"
        lowKey="low"
        closeKey="close"
        volumeKey="volume"
        zoom
        onClick={(e) => setText(`${String(e.x)}: opened at ${e.open}, closed at ${e.close}`)}
        height={280}
      />
      <output className="demo-output">{text}</output>
    </>
  );
}
