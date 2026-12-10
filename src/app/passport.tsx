import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchPassport, savePassport, validatePassport, type PassportErrors } from '@/data/visaHints';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { PassportScreen } from '@/features/profile/PassportScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function PassportRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [country, setCountry] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [errors, setErrors] = useState<PassportErrors>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  // Loaded once, so edits aren't reset when the screen regains focus.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchPassport(getSupabaseClient(), userId)
      .then((saved) => {
        if (cancelled) return;
        setCountry(saved.country);
        setExpiresOn(saved.expiresOn);
        setLoaded(true);
      })
      .catch((error) => {
        console.warn('Failed to load the passport details:', error);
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
    const invalid = validatePassport({ country, expiresOn });
    setErrors(invalid ?? {});
    if (invalid) return;
    busy.current = true;
    setSaving(true);
    setErrorMessage(null);
    try {
      await savePassport(getSupabaseClient(), userId, { country, expiresOn });
      back();
    } catch (error) {
      console.warn('Failed to save the passport details:', error);
      setErrorMessage("Couldn't save. Please try again.");
      setSaving(false);
    } finally {
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (failed) {
    return <ErrorScreen title="Passport" message="Couldn't load your passport details. Please try again." actionLabel="Try again" onAction={retry} testID="passport-load-error" />;
  }
  if (!loaded) return <LoadingScreen title="Passport" testID="passport-loading" />;
  return (
    <PassportScreen
      country={country}
      onCountryChange={setCountry}
      expiresOn={expiresOn}
      onExpiresOnChange={setExpiresOn}
      errors={errors}
      saving={saving}
      errorMessage={errorMessage}
      onSave={onSave}
      onBack={back}
    />
  );
}
