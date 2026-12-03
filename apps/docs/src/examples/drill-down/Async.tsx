import { BarChart, DrillDown, PieChart } from '@startupjafari/charts';
import { useState } from 'react';
import { enrolment, type Unit } from '../data';

interface Row {
  name: string;
  value: number;
  leaf: boolean;
}

const toRows = (units: readonly Unit[]): Row[] =>
  units.map((u) => ({ name: u.name, value: u.value, leaf: !u.children?.length }));

/** Stands in for a request: the children of the unit at `names`, after a short delay. */
async function fetchChildren(names: readonly string[]): Promise<Row[]> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  let units: readonly Unit[] = enrolment;
  for (const name of names) units = units.find((u) => u.name === name)?.children ?? [];
  return toRows(units);
}

/**
 * Children load on demand (`loadChildren`, once per item, with a loading state) and the
 * path is controlled: keep it in the URL or in the app state.
 */
export default function Async() {
  const [path, setPath] = useState<string[]>([]);
  return (
    <>
      <DrillDown
        data={toRows(enrolment)}
        loadChildren={(item, parents) => fetchChildren([...parents, item].map((r) => r.name))}
        isLeaf={(item) => item.leaf}
        path={path}
        onPathChange={setPath}
        render={({ items, depth, drill }) =>
          depth === 0 ? (
            <PieChart data={items} labelKey="name" valueKey="value" height={260} {...drill} />
          ) : (
            <BarChart data={items} xKey="name" yKey="value" height={260} {...drill} />
          )
        }
      />
      <output className="demo-output">
        path: {path.length ? path.join(' / ') : '(top level)'}
      </output>
    </>
  );
}
