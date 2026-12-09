import { useLocalSearchParams } from 'expo-router';

import { parseInviteToken } from '@/data/invites';
import { JoinTripContainer } from '@/features/invites/JoinTripContainer';

/**
 * The web invite link: https://<web address>/invite?t=<token>. A plain page with a query string, so it works on
 * any static host without routing rules. (tomo://invite/<token> and /invite/<token> go to [token].tsx.)
 */
export default function WebInviteLinkRoute() {
  const { t } = useLocalSearchParams<{ t?: string }>();
  const parsed = t ? parseInviteToken(t) : null;
  return <JoinTripContainer key={parsed ?? 'paste'} linkToken={parsed} />;
}
