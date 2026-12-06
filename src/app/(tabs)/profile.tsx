import { router } from 'expo-router';
import { PHOTO_CREDITS } from '@/content/photoCredits';
import { useCallback, useState } from 'react';

import { fetchProfile } from '@/data/profile';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useFocusLoad } from '@/lib/useFocusLoad';

export default function ProfileRoute() {
  const { session, signOut } = useAuth();
  const userId = session?.user.id ?? null;
  const load = useCallback(() => fetchProfile(getSupabaseClient(), userId!), [userId]);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your profile.");
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // On success the session becomes null and (tabs)/_layout.tsx redirects to /sign-in, so there's no
  // navigation here; this route unmounts mid-flight, hence no state update after a successful sign-out.
  const handleSignOut = async () => {
    setErrorMessage(null);
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      console.warn('Sign-out failed:', error);
      setErrorMessage("Couldn't sign out. Please try again.");
      setSigningOut(false);
    }
  };

  return (
    <ProfileScreen
      profile={
        state.status === 'ready'
          ? { name: state.data.displayName, email: session?.user.email ?? '', photoUrl: state.data.photoUrl }
          : undefined
      }
      profileError={state.status === 'error' ? state.message : null}
      onRetryProfile={retry}
      onEditProfile={() => router.push('/edit-profile')}
      onSignOut={handleSignOut}
      signingOut={signingOut}
      errorMessage={errorMessage}
      onOpenIntro={() => router.push('/onboarding')}
      onOpenPrivacy={() => router.push('/privacy')}
      // Only once there are credits to show.
      onOpenCredits={PHOTO_CREDITS.length > 0 ? () => router.push('/photo-credits') : undefined}
      onDeleteAccount={() => router.push('/delete-account')}
    />
  );
}
