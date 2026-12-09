import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share } from 'react-native';

import { createInviteLink, fetchInviteData, inviteMessage, webInviteLink } from '@/data/invites';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { InviteScreen } from '@/features/invites/InviteScreen';
import { formatShortDate } from '@/lib/dateFormat';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

/**
 * https://<web address>/invite?t=<token> once EXPO_PUBLIC_WEB_URL is set. Until then tomo://invite/<token> in the
 * apps, and http://localhost:8091/invite/<token> on the web dev server.
 */
function linkFor(token: string): string {
  return webInviteLink(process.env.EXPO_PUBLIC_WEB_URL, token) ?? Linking.createURL(`invite/${token}`);
}

/** Create, share or reset the trip's invite link. Any trip member can (user decision 2026-12-03). */
export default function InviteRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const load = useCallback(() => fetchInviteData(getSupabaseClient(), tripId), [tripId]);
  const { state, retry, update } = useFocusLoad(tripId ? load : null, "Couldn't load this trip's invite link. Please try again.");
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  if (state.status === 'loading') return <LoadingScreen title="Invite travellers" testID="invite-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Invite travellers" message={state.message} actionLabel="Try again" onAction={retry} testID="invite-load-error" />;
  }
  const { trip, invite } = state.data;

  async function onCreateOrReset() {
    if (working) return;
    setWorking(true);
    setErrorMessage(null);
    try {
      const fresh = await createInviteLink(getSupabaseClient(), trip.id);
      update((data) => ({ ...data, invite: fresh }));
    } catch (e) {
      console.warn('Failed to create invite link:', e);
      setErrorMessage("Couldn't create an invite link. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  async function onShare() {
    if (!invite) return;
    setErrorMessage(null);
    try {
      await Share.share({ message: inviteMessage(trip.destination, linkFor(invite.token)) });
    } catch (e) {
      // e.g. a browser without a share sheet; the link is shown and selectable above.
      console.warn('Share failed:', e);
      setErrorMessage('Sharing isn’t available here. Copy the link above instead.');
    }
  }

  return (
    <InviteScreen
      destination={trip.destination}
      link={invite ? linkFor(invite.token) : null}
      expiresLabel={invite ? formatShortDate(localIsoDate(new Date(invite.expiresAt)), LOCALE) : null}
      working={working}
      errorMessage={errorMessage}
      onCreate={onCreateOrReset}
      onShare={onShare}
      onReset={onCreateOrReset}
      onBack={onBack}
    />
  );
}
