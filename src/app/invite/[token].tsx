import { useLocalSearchParams } from 'expo-router';

import { parseInviteToken } from '@/data/invites';
import { JoinTripContainer } from '@/features/invites/JoinTripContainer';

/**
 * Where an invite link lands: prava://invite/<token> (or /invite/<token> on web). Outside the tabs so
 * it opens for signed-out people too. A malformed token falls back to the paste form.
 */
export default function InviteLinkRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const parsed = token ? parseInviteToken(token) : null;
  return <JoinTripContainer key={parsed ?? 'paste'} linkToken={parsed} />;
}
