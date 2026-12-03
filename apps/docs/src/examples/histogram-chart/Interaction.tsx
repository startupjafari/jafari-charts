import { HistogramChart } from '@startupjafari/charts';
import { useState } from 'react';
import { examScores } from '../data';

export default function Interaction() {
  const [text, setText] = useState('Click a bin');
  return (
    <>
      <HistogramChart
        data={examScores}
        valueKey="score"
        bins={20}
        zoom
        onClick={(e) => setText(`${e.bin.label}: ${e.bin.counts.score} students`)}
        height={240}
      />
      <output className="demo-output">{text}</output>
    </>
  );
}
