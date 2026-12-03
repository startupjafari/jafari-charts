import { GanttChart } from '@startupjafari/charts';
import { releasePlan } from '../data';

/** One row per task: progress is solid, the rest pale; arrows follow `dependenciesKey`;
 * a task without an end is a milestone. */
export default function Gantt() {
  return (
    <GanttChart
      data={releasePlan}
      labelKey="task"
      startKey="start"
      endKey="end"
      progressKey="done"
      dependenciesKey="after"
      groupKey="team"
      title="Release plan"
    />
  );
}
