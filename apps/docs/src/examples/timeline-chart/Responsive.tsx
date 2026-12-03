import { GanttChart } from '@startupjafari/charts';
import { releasePlan } from '../data';

export default function Responsive() {
  return (
    <div style={{ maxWidth: 320, margin: '0 auto' }}>
      <GanttChart
        data={releasePlan}
        labelKey="task"
        startKey="start"
        endKey="end"
        progressKey="done"
        yAxis={{ maxLabelWidth: 64 }}
      />
    </div>
  );
}
