import { TreeChart } from '@startupjafari/charts';
import { useState } from 'react';
import { enrolment } from '../data';

/** Starts with faculties collapsed; the collapsed keys are controlled. */
export default function Interaction() {
  const [collapsed, setCollapsed] = useState<string[]>([
    'Engineering',
    'Medicine',
    'Economics',
    'Law',
  ]);
  return (
    <>
      <TreeChart
        data={{ name: 'University', children: enrolment }}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        height={380}
      />
      <output className="demo-output">collapsed: {collapsed.join(', ') || '(none)'}</output>
    </>
  );
}
