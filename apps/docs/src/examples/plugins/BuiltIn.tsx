import {
  eventMarkersPlugin,
  LineChart,
  thresholdBandPlugin,
  watermarkPlugin,
} from '@startupjafari/charts';
import { activity } from '../data';

// Plugins are plain objects: create them once, outside render.
const plugins = [
  thresholdBandPlugin({
    bands: [{ from: 440, to: 520, label: 'Target range' }],
    lines: [{ value: 560, label: 'Capacity' }],
  }),
  eventMarkersPlugin({
    events: [
      { x: '2025-09-15', label: 'Term starts' },
      { x: '2025-10-20', label: 'Midterms' },
      { x: '2025-11-17', label: 'Release 2.0' },
    ],
  }),
  watermarkPlugin({ text: 'Draft' }),
];

export default function BuiltIn() {
  return (
    <LineChart
      data={activity}
      xKey="date"
      yKey="students"
      plugins={plugins}
      height={260}
      title="Active students"
    />
  );
}
