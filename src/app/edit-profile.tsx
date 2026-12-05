import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { fetchProfile, type Profile } from '@/data/profile';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { EditProfileContainer } from '@/features/profile/EditProfileContainer';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function EditProfileRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<{ profile?: Profile; failed?: boolean }>({});
  const [attempt, setAttempt] = useState(0);

  // Loaded once, not on every focus: returning from the system's file chooser must not reset edits.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchProfile(getSupabaseClient(), userId)
      .then((profile) => {
        if (!cancelled) setState({ profile });
      })
      .catch((error) => {
        console.warn('Failed to load the profile:', error);
        if (!cancelled) setState({ failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const retry = useCallback(() => {
    setState({});
    setAttempt((n) => n + 1);
  }, []);

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (state.failed) {
    return <ErrorScreen title="Edit profile" message="Couldn't load your profile. Please try again." actionLabel="Try again" onAction={retry} testID="edit-profile-load-error" />;
  }
  if (!state.profile) return <LoadingScreen title="Edit profile" testID="edit-profile-loading" />;

  return <EditProfileContainer userId={session.user.id} email={session.user.email ?? ''} profile={state.profile} onDone={back} />;
}
