import { NetworkChart } from '@startupjafari/charts';
import { useMemo } from 'react';

/**
 * 1,000 nodes: above 256 nodes the repulsion uses a Barnes–Hut quadtree, and the layout runs
 * a fixed number of steps, so its cost stays bounded.
 */
export default function Large() {
  const graph = useMemo(() => {
    const nodes = Array.from({ length: 1000 }, (_, i) => ({ id: i, group: `Cluster ${i % 6}` }));
    const links = nodes.slice(1).map((n, i) => ({
      source: n.id,
      // Each node links to an earlier node of its cluster: six trees.
      target: Math.max(0, i + 1 - 6 - ((i * 7919) % 5) * 6),
    }));
    return { nodes, links };
  }, []);
  return (
    <NetworkChart
      nodes={graph.nodes}
      links={graph.links}
      nodeSize={3}
      iterations={150}
      renderer="canvas"
      height={420}
    />
  );
}
