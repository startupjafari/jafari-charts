import { SankeyChart, type SankeyItemEvent } from '@startupjafari/charts';
import { useState } from 'react';
import { budgetFlows } from '../data';

type Flow = (typeof budgetFlows)[number];

/** Hover highlights a node with its flows; click (or Enter) reports a node or a flow. */
export default function Interaction() {
  const [picked, setPicked] = useState<SankeyItemEvent<Flow> | null>(null);
  return (
    <>
      <SankeyChart data={budgetFlows} onClick={setPicked} height={340} />
      <output className="demo-output">
        {picked ? `${picked.type}: ${picked.name} = ${picked.value}` : 'Click a node or a flow'}
      </output>
    </>
  );
}
