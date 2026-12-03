import { router } from 'expo-router';
import { useState } from 'react';

import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';

export default function ProfileRoute() {
  const { signOut } = useAuth();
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
      onSignOut={handleSignOut}
      signingOut={signingOut}
      errorMessage={errorMessage}
      onOpenPrivacy={() => router.push('/privacy')}
      onDeleteAccount={() => router.push('/delete-account')}
    />
  );
}
