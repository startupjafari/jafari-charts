import { TimelineChart } from '@startupjafari/charts';
import { roomBookings } from '../data';

export default function States() {
  return (
    <TimelineChart
      data={roomBookings.slice(0, 0)}
      startKey="from"
      endKey="to"
      laneKey="room"
      emptyMessage="No bookings today"
      height={200}
    />
  );
}
