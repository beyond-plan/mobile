import { JoinTripContainer } from '@/features/invites/JoinTripContainer';

/** Trips → Join a trip: paste an invite link (for chat apps that don't make app links tappable). */
export default function JoinTripRoute() {
  return <JoinTripContainer linkToken={null} />;
}
