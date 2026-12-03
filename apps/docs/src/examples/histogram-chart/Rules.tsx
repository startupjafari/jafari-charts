import { HistogramChart } from '@startupjafari/charts';
import { replyMinutes } from '../data';

/** Long-tailed data: Freedman–Diaconis uses the interquartile range, so the tail does not
 * swallow the detail near zero. */
export default function Rules() {
  return (
    <HistogramChart
      data={replyMinutes}
      bins="freedman-diaconis"
      label="Applications"
      binFormatter={(a, b) => `${a}–${b} min`}
      height={260}
    />
  );
}
