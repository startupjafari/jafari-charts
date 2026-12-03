import { BarChart, DrillDown } from '@startupjafari/charts';
import { enrolment } from '../data';

/**
 * Your own header instead of the built-in breadcrumbs (`breadcrumbs={false}`): the level
 * gives the path and `up` / `goTo`. Here every level is the same bar chart.
 */
export default function Custom() {
  return (
    <DrillDown
      data={enrolment}
      breadcrumbs={false}
      render={({ items, path, up, depth, drill, parent }) => (
        <div>
          <div className="demo-controls">
            <button type="button" className="btn btn-sm" disabled={!depth} onClick={() => up()}>
              ↑ Up
            </button>
            <strong>{parent ? parent.name : 'All faculties'}</strong>
            <span className="demo-caption">
              {path.length ? `level ${depth + 1}` : 'click a bar'}
            </span>
          </div>
          <BarChart data={items} xKey="name" yKey="value" height={240} {...drill} />
        </div>
      )}
    />
  );
}
