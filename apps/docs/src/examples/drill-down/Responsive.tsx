import { DonutChart, DrillDown, HorizontalBarChart } from '@startupjafari/charts';
import { enrolment } from '../data';

/** In a narrow column the breadcrumbs stay on one line and the levels fill the width. */
export default function Responsive() {
  return (
    <DrillDown
      data={enrolment}
      defaultPath={['Engineering']}
      render={({ items, depth, drill }) =>
        depth === 0 ? (
          <DonutChart data={items} labelKey="name" valueKey="value" height={240} {...drill} />
        ) : (
          <HorizontalBarChart data={items} xKey="name" yKey="value" height={240} {...drill} />
        )
      }
    />
  );
}
