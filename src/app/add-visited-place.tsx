import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';

import { addVisitedPlace, validateVisitedPlace, type VisitedPlaceErrors } from '@/data/visitedPlaces';
import { AddVisitedPlaceScreen } from '@/features/profile/AddVisitedPlaceScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

const back = () => (router.canGoBack() ? router.back() : router.replace('/trail-stamps'));

export default function AddVisitedPlaceRoute() {
  const { session, initializing } = useAuth();
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [year, setYear] = useState('');
  const [errors, setErrors] = useState<VisitedPlaceErrors>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busy = useRef(false);

  async function onSave() {
    if (busy.current) return;
    setErrorMessage(null);
    const { errors: found, value } = validateVisitedPlace({ country, city, year }, new Date().getFullYear());
    setErrors(found);
    if (!value) return;
    busy.current = true;
    setSaving(true);
    try {
      await addVisitedPlace(getSupabaseClient(), value);
      back();
    } catch (error) {
      console.warn('Failed to add the place:', error);
      const limit = typeof error === 'object' && error !== null && 'code' in error && (error as { code?: string }).code === '23514';
      setErrorMessage(limit ? 'You can keep up to 300 places.' : "Couldn't save. Please try again.");
      setSaving(false);
    } finally {
      busy.current = false;
    }
  }

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <AddVisitedPlaceScreen
      country={country}
      onCountryChange={setCountry}
      city={city}
      onCityChange={setCity}
      year={year}
      onYearChange={setYear}
      errors={errors}
      saving={saving}
      errorMessage={errorMessage}
      onSave={onSave}
      onBack={back}
    />
  );
}
