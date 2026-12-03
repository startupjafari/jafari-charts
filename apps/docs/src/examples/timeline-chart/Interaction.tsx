import { ChartReferenceLine, GanttChart } from '@startupjafari/charts';
import { useState } from 'react';
import { releasePlan } from '../data';

const TODAY = Date.UTC(2026, 2, 9);

/** Zoom and pan the time axis (Ctrl/⌘ + wheel, pinch, + / −, drag); a reference line marks today. */
export default function Interaction() {
  const [text, setText] = useState('Click a task');
  return (
    <>
      <GanttChart
        data={releasePlan}
        labelKey="task"
        startKey="start"
        endKey="end"
        progressKey="done"
        dependenciesKey="after"
        zoom
        onClick={(e) => setText(`${e.datum.task}: ${Math.round((e.datum.done ?? 0) * 100)}% done`)}
      >
        {/* As in horizontal bar charts, `y` is the value (here: time) axis. */}
        <ChartReferenceLine y={TODAY} label="Today" />
      </GanttChart>
      <output className="demo-output">{text}</output>
    </>
  );
}
