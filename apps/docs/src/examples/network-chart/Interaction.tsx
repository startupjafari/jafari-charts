import { NetworkChart, type NetworkItemEvent } from '@startupjafari/charts';
import { useState } from 'react';
import { coauthors } from '../data';

type Node = (typeof coauthors.nodes)[number];
type Link = (typeof coauthors.links)[number];

/** A plain wheel zooms here; dragged nodes stay where they are dropped. */
export default function Interaction() {
  const [picked, setPicked] = useState<NetworkItemEvent<Node, Link> | null>(null);
  return (
    <>
      <NetworkChart
        nodes={coauthors.nodes}
        links={coauthors.links}
        zoom={{ wheel: true }}
        onClick={setPicked}
        height={380}
      />
      <output className="demo-output">
        {picked
          ? `${picked.type}: ${picked.name} (${picked.value} ${picked.type === 'node' ? 'links' : 'papers'})`
          : 'Click a node or a link'}
      </output>
    </>
  );
}
