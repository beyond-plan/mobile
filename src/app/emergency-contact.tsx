import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchEmergencyContact, saveEmergencyContact, validateEmergencyContact, type EmergencyContactErrors } from '@/data/emergencyContact';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { EmergencyContactScreen } from '@/features/profile/EmergencyContactScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function EmergencyContactRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<EmergencyContactErrors>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  // Loaded once, so edits aren't reset when the screen regains focus.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchEmergencyContact(getSupabaseClient(), userId)
      .then((contact) => {
        if (cancelled) return;
        setName(contact?.name ?? '');
        setPhone(contact?.phone ?? '');
        setLoaded(true);
      })
      .catch((error) => {
        console.warn('Failed to load the emergency contact:', error);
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
    const invalid = validateEmergencyContact({ name, phone });
    setErrors(invalid ?? {});
    if (invalid) return;
    busy.current = true;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveEmergencyContact(getSupabaseClient(), userId, { name, phone });
      back();
    } catch (error) {
      console.warn('Failed to save the emergency contact:', error);
      setErrorMessage("Couldn't save. Please try again.");
      setSaving(false);
    } finally {
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (failed) {
    return <ErrorScreen title="Emergency contact" message="Couldn't load your emergency contact. Please try again." actionLabel="Try again" onAction={retry} testID="emergency-contact-load-error" />;
  }
  if (!loaded) return <LoadingScreen title="Emergency contact" testID="emergency-contact-loading" />;
  return (
    <EmergencyContactScreen
      name={name}
      phone={phone}
      onNameChange={setName}
      onPhoneChange={setPhone}
      errors={errors}
      saving={saving}
      errorMessage={errorMessage}
      onSave={onSave}
      onBack={back}
    />
  );
}
