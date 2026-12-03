import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { deleteMyAccount, isDeleteConfirmed } from '@/data/account';
import { DeleteAccountScreen } from '@/features/profile/DeleteAccountScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

/** Profile → Delete account. Outside the tabs so it can finish after the session ends. */
export default function DeleteAccountRoute() {
  const { session, initializing } = useAuth();
  const [confirmation, setConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (initializing) return null;
  // Also where this lands once the account is gone and the session clears.
  if (!session) return <Redirect href="/sign-in" />;
  const userId = session.user.id;

  async function onDelete() {
    if (deleting || !isDeleteConfirmed(confirmation)) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteMyAccount(getSupabaseClient(), userId);
      // The session is now cleared; the redirect above takes over.
    } catch (e) {
      console.warn('Failed to delete account:', e);
      setErrorMessage("Couldn't delete your account. Your account still exists; please try again.");
      setDeleting(false);
    }
  }

  return (
    <DeleteAccountScreen
      confirmation={confirmation}
      onConfirmationChange={setConfirmation}
      canDelete={isDeleteConfirmed(confirmation)}
      deleting={deleting}
      errorMessage={errorMessage}
      onDelete={onDelete}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
    />
  );
}
