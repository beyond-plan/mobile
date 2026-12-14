import { router } from 'expo-router';
import { PHOTO_CREDITS } from '@/content/photoCredits';
import { useCallback, useState } from 'react';

import { executeOutboxOp } from '@/data/outboxExecute';
import { flushOutbox } from '@/lib/outbox';
import { fetchProfile } from '@/data/profile';
import { fetchProfileStats } from '@/data/profileStats';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

export default function ProfileRoute() {
  const { session, signOut } = useAuth();
  const userId = session?.user.id ?? null;
  const load = useCallback(() => fetchProfile(getSupabaseClient(), userId!), [userId]);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your profile.", useCacheKey(`profile`));
  const loadStats = useCallback(() => fetchProfileStats(getSupabaseClient(), new Date().toISOString().slice(0, 10)), []);
  // Optional extra: if it can't load, the rest of the page still works.
  const { state: statsState } = useFocusLoad(userId ? loadStats : null, "Couldn't load your travel numbers.", useCacheKey(`profile-stats`));
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // On success the session becomes null and (tabs)/_layout.tsx redirects to /sign-in, so there's no
  // navigation here; this route unmounts mid-flight, hence no state update after a successful sign-out.
  const handleSignOut = async () => {
    setErrorMessage(null);
    setSigningOut(true);
    try {
      // Changes made offline would be lost on sign-out, so send them first; if they can't be sent, stay signed in.
      if (userId) {
        const left = await flushOutbox(userId, (op) => executeOutboxOp(getSupabaseClient(), userId, op));
        if (left.remaining > 0) {
          setErrorMessage(`${left.remaining} ${left.remaining === 1 ? 'change' : 'changes'} made offline haven’t been sent yet. Connect to the internet and try again, so nothing is lost.`);
          setSigningOut(false);
          return;
        }
      }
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
      stats={statsState.status === 'ready' ? statsState.data : null}
      onOpenMyDocuments={() => router.push('/my-documents')}
      onOpenEmergencyContact={() => router.push('/emergency-contact')}
      onOpenUpiId={() => router.push('/upi-id')}
      onOpenPassport={() => router.push('/passport')}
      onOpenTrailStamps={() => router.push('/trail-stamps')}
      onOpenHelp={() => router.push('/help')}
      onOpenAbout={() => router.push('/about')}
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
