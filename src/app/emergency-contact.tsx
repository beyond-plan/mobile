import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { EMPTY_EMERGENCY_INFO, fetchEmergencyInfo, saveEmergencyInfo, validateEmergencyInfo, type EmergencyInfo, type EmergencyInfoErrors } from '@/data/emergencyContact';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { EmergencyContactScreen } from '@/features/profile/EmergencyContactScreen';
import { loadCardDetails, saveCardDetails } from '@/lib/emergencyCardStore';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function EmergencyContactRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [info, setInfo] = useState<EmergencyInfo>(EMPTY_EMERGENCY_INFO);
  const [errors, setErrors] = useState<EmergencyInfoErrors>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  // Loaded once, so edits aren't reset when the screen regains focus.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchEmergencyInfo(getSupabaseClient(), userId)
      .then((saved) => {
        if (cancelled) return;
        setInfo(saved);
        setLoaded(true);
      })
      .catch((error) => {
        console.warn('Failed to load the emergency info:', error);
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
    const invalid = validateEmergencyInfo(info);
    setErrors(invalid ?? {});
    if (invalid) return;
    busy.current = true;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveEmergencyInfo(getSupabaseClient(), userId, info);
      // Keep the emergency card's offline copy current, even if the card hasn't been opened yet.
      const card = await loadCardDetails(userId);
      await saveCardDetails(userId, { name: card?.name ?? '', info });
      back();
    } catch (error) {
      console.warn('Failed to save the emergency info:', error);
      setErrorMessage("Couldn't save. Please try again.");
      setSaving(false);
    } finally {
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  if (failed) {
    return <ErrorScreen title="Emergency info" message="Couldn't load your emergency info. Please try again." actionLabel="Try again" onAction={retry} testID="emergency-contact-load-error" />;
  }
  if (!loaded) return <LoadingScreen title="Emergency info" testID="emergency-contact-loading" />;
  return (
    <EmergencyContactScreen
      name={info.name}
      phone={info.phone}
      onNameChange={(name) => setInfo((i) => ({ ...i, name }))}
      onPhoneChange={(phone) => setInfo((i) => ({ ...i, phone }))}
      bloodGroup={info.bloodGroup}
      onBloodGroupChange={(bloodGroup) => setInfo((i) => ({ ...i, bloodGroup }))}
      medicalNotes={info.medicalNotes}
      onMedicalNotesChange={(medicalNotes) => setInfo((i) => ({ ...i, medicalNotes }))}
      shareContact={info.shareContact}
      onShareContactChange={(shareContact) => setInfo((i) => ({ ...i, shareContact }))}
      shareMedical={info.shareMedical}
      onShareMedicalChange={(shareMedical) => setInfo((i) => ({ ...i, shareMedical }))}
      errors={errors}
      saving={saving}
      errorMessage={errorMessage}
      onSave={onSave}
      onShowCard={() => router.push('/emergency-card')}
      onAddHealthDocument={() => router.push({ pathname: '/my-documents', params: { add: 'health' } })}
      onBack={back}
    />
  );
}
