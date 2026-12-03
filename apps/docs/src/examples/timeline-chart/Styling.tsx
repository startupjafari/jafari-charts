import { GanttChart } from '@startupjafari/charts';
import { releasePlan } from '../data';

export default function Styling() {
  return (
    <GanttChart
      data={releasePlan}
      labelKey="task"
      startKey="start"
      endKey="end"
      groupKey="team"
      colors={['#8B5CF6', '#14B8A6', '#F59E0B']}
      labels="auto"
      barSize={14}
      barRadius={7}
      grid={false}
    />
  );
}
