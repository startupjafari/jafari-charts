import { DrillDown, PieChart } from '@startupjafari/charts';

/** A level without items shows the chart's empty state; loading and errors come from `drill`. */
export default function States() {
  return (
    <DrillDown
      data={[] as { name: string; value: number }[]}
      render={({ items, drill }) => (
        <PieChart
          data={items}
          labelKey="name"
          valueKey="value"
          emptyMessage="No faculties yet"
          height={220}
          {...drill}
        />
      )}
    />
  );
}
