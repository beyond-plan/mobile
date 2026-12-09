import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { fetchInvitePreview, InviteJoinError, joinTripWithInvite, parseInviteToken, type InvitePreview } from '@/data/invites';
import { clearPendingInvite, rememberPendingInvite } from '@/lib/pendingInvite';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

import { JoinTripScreen } from './JoinTripScreen';

/**
 * Joining a trip, either from an opened invite link (`linkToken`) or by pasting one (`linkToken` null,
 * from Trips → Join a trip). A signed-out person signs in first and is brought back here.
 */
export function JoinTripContainer({ linkToken }: { linkToken: string | null }) {
  const { session, initializing } = useAuth();
  const [pastedLink, setPastedLink] = useState('');
  const [joining, setJoining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<InvitePreview | 'gone' | 'paused' | null>(null);

  // Only a nicety: if it can't be read, the screen works as before.
  useEffect(() => {
    if (!linkToken) return;
    let current = true;
    Promise.resolve()
      .then(() => fetchInvitePreview(getSupabaseClient(), linkToken))
      .then((result) => current && setPreview(result))
      .catch((e) => console.warn('Failed to preview the invite:', e));
    return () => {
      current = false;
    };
  }, [linkToken]);

  // Back here after signing in: the remembered link has done its job.
  useEffect(() => {
    if (session && linkToken) clearPendingInvite();
  }, [session, linkToken]);

  if (initializing) return null;

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const onSignIn = () => {
    if (linkToken) rememberPendingInvite(linkToken);
    router.push('/sign-in');
  };

  async function onJoin() {
    if (joining) return;
    const token = linkToken ?? parseInviteToken(pastedLink);
    if (!token) {
      setErrorMessage("That doesn't look like a Tomo invite link.");
      return;
    }
    setJoining(true);
    setErrorMessage(null);
    try {
      const tripId = await joinTripWithInvite(getSupabaseClient(), token);
      router.replace({ pathname: '/trips/[tripId]', params: { tripId } });
    } catch (e) {
      console.warn('Failed to join trip:', e);
      setErrorMessage(e instanceof InviteJoinError ? e.message : "Couldn't join this trip. Please try again.");
      setJoining(false);
    }
  }

  return (
    <JoinTripScreen
      fromLink={linkToken !== null}
      preview={preview}
      pastedLink={pastedLink}
      onPastedLinkChange={setPastedLink}
      signedIn={Boolean(session)}
      joining={joining}
      errorMessage={errorMessage}
      onJoin={onJoin}
      onSignIn={onSignIn}
      onBack={onBack}
    />
  );
}
