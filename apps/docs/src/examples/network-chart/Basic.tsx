import { NetworkChart } from '@startupjafari/charts';
import { coauthors } from '../data';

/**
 * Nodes and links placed by a force layout (deterministic: the same data and `seed` give the
 * same picture). Drag nodes; Ctrl/⌘ + wheel or pinch zooms, drag pans a zoomed view.
 */
export default function Basic() {
  return (
    <NetworkChart
      nodes={coauthors.nodes}
      links={coauthors.links}
      title="Co-authorship by faculty"
      height={420}
    />
  );
}
