import { SunburstChart } from '@startupjafari/charts';
import { useState } from 'react';
import { enrolment } from '../data';

/** Controlled zoom: the path of the arc in the centre (`[]` = everything). */
export default function Drilldown() {
  const [path, setPath] = useState<string[]>(['Engineering']);
  return (
    <>
      <SunburstChart
        data={enrolment}
        drilldownPath={path}
        onDrilldownPathChange={setPath}
        height={360}
      />
      <output className="demo-output">
        path: {path.length ? path.join(' / ') : '(everything)'}
      </output>
    </>
  );
}
