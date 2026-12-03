import { SunburstChart } from '@startupjafari/charts';
import { courseLoad } from '../data';

/** Flat rows grouped by `groupKey` and `subgroupKey`; `labelKey` names the outer arcs. */
export default function Rows() {
  return (
    <SunburstChart
      data={courseLoad}
      groupKey="faculty"
      subgroupKey="department"
      labelKey="course"
      valueKey="hours"
      valueFormatter={(v) => `${v} h`}
      height={380}
    />
  );
}
