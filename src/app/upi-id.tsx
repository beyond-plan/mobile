import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchUpiId, saveUpiId, validateUpiId } from '@/data/upi';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { UpiIdScreen } from '@/features/profile/UpiIdScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function UpiIdRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  // Loaded once, so edits aren't reset when the screen regains focus.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchUpiId(getSupabaseClient(), userId)
      .then((saved) => {
        if (cancelled) return;
        setValue(saved);
        setLoaded(true);
      })
      .catch((error) => {
        console.warn('Failed to load the UPI ID:', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  async function onSave() {
    if (busy.current || !userId) return;
    const invalid = validateUpiId(value);
    setError(invalid ?? undefined);
    if (invalid) return;
    busy.current = true;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveUpiId(getSupabaseClient(), userId, value);
      back();
    } catch (error) {
      console.warn('Failed to save the UPI ID:', error);
      setErrorMessage("Couldn't save. Please try again.");
      setSaving(false);
    } finally {
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (failed) {
    return <ErrorScreen title="UPI ID" message="Couldn't load your UPI ID. Please try again." actionLabel="Try again" onAction={retry} testID="upi-id-load-error" />;
  }
  if (!loaded) return <LoadingScreen title="UPI ID" testID="upi-id-loading" />;
  return (
    <UpiIdScreen value={value} onChange={setValue} error={error} saving={saving} errorMessage={errorMessage} onSave={onSave} onBack={back} />
  );
}
