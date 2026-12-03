import { BarChart, DonutChart, DrillDown, HorizontalBarChart } from '@startupjafari/charts';
import { enrolment } from '../data';

/** Faculties as a donut; click one for its departments (bars), then a department for its groups. */
export default function Basic() {
  return (
    <DrillDown
      data={enrolment}
      rootLabel="University"
      render={({ items, depth, drill }) =>
        depth === 0 ? (
          <DonutChart data={items} labelKey="name" valueKey="value" height={280} {...drill} />
        ) : depth === 1 ? (
          <BarChart
            data={items}
            xKey="name"
            yKey="value"
            label="Students"
            height={280}
            {...drill}
          />
        ) : (
          <HorizontalBarChart
            data={items}
            xKey="name"
            yKey="value"
            label="Students"
            height={280}
            {...drill}
          />
        )
      }
    />
  );
}
