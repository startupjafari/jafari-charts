import { SunburstChart } from '@startupjafari/charts';
import { enrolment } from '../data';

/** Rings from the centre out: faculty → department → group. Click an arc to zoom into it. */
export default function Basic() {
  return (
    <SunburstChart
      data={{ name: 'University', children: enrolment }}
      valueFormatter={(v) => `${v} students`}
      title="Students by faculty, department and group"
      height={380}
    />
  );
}
