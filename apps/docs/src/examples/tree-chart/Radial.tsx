import { TreeChart } from '@startupjafari/charts';
import { enrolment } from '../data';

/** The same tree around the root; leaves keep their names on the outside. */
export default function Radial() {
  return (
    <TreeChart
      data={{ name: 'University', children: enrolment }}
      orientation="radial"
      height={440}
    />
  );
}
