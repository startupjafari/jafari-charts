import { TreeChart } from '@startupjafari/charts';
import { enrolment } from '../data';

/** A tidy tree: click a parent to collapse or expand it. */
export default function Basic() {
  return (
    <TreeChart
      data={{ name: 'University', children: enrolment }}
      valueFormatter={(v) => `${v} students`}
      height={420}
    />
  );
}
