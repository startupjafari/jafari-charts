import { HistogramChart } from '@startupjafari/charts';

export default function States() {
  return <HistogramChart data={[] as number[]} emptyMessage="No scores yet" height={220} />;
}
