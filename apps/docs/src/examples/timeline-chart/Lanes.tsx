import { TimelineChart } from '@startupjafari/charts';
import { roomBookings } from '../data';

/** `laneKey` puts several items in a row; overlapping bookings stack inside their room. */
export default function Lanes() {
  return (
    <TimelineChart
      data={roomBookings}
      startKey="from"
      endKey="to"
      laneKey="room"
      labelKey="course"
      title="Room bookings"
    />
  );
}
