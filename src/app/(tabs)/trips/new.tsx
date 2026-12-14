import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { defaultCurrencyForLocale, DEFAULT_CURRENCY } from '@/data/currencies';
import { createTrip, validateCreateTripInput, type CreateTripFieldErrors } from '@/data/trips';
import type { TripStop } from '@/data/tripStops';
import { CreateTripScreen } from '@/features/trips/CreateTripScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

/**
 * Trip creation — the first F7 core journey (trip creation with owner membership). No approved
 * visual reference exists for this screen; see CreateTripScreen's own doc comment, and the report
 * for this change on the still-missing Create Trip mockup.
 */
export default function CreateTripRoute() {
  const { session } = useAuth();
  const [destinationQuery, setDestinationQuery] = useState('');
  const [destinationConfirmed, setDestinationConfirmed] = useState(false);
  const [country, setCountry] = useState<string | null>(null);
  const [extraStops, setExtraStops] = useState<TripStop[]>([]);
  const [firstNights, setFirstNights] = useState<number | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [fieldErrors, setFieldErrors] = useState<CreateTripFieldErrors | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Only pre-fills the currency; never overrides a choice the user already made.
  const currencyTouched = useRef(false);

  useEffect(() => {
    if (!session) return;
    const userId = session.user.id;
    let cancelled = false;
    async function loadDefaultCurrency() {
      try {
        const { data, error } = await getSupabaseClient().from('profiles').select('locale').eq('id', userId).single();
        if (cancelled || error || !data || currencyTouched.current) return;
        setCurrency(defaultCurrencyForLocale(data.locale));
      } catch (error) {
        console.warn('Failed to load profile locale for a currency default:', error);
      }
    }
    loadDefaultCurrency();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/trips'));

  async function onSubmit() {
    // Guards a double-tap landing before the Button's own `loading`-disabled re-render commits, in
    // addition to the Button already disabling itself while `submitting` is true.
    if (submitting) return;

    if (!session) {
      setErrorMessage('You need to be signed in to create a trip.');
      return;
    }

    const input = { destination: destinationConfirmed ? destinationQuery : '', startDate, endDate, budgetAmount, currency, country, extraStops, firstNights };
    const errors = validateCreateTripInput(input);
    setFieldErrors(errors);
    if (errors) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const trip = await createTrip(getSupabaseClient(), session.user.id, input);
      router.replace({ pathname: '/trips/[tripId]', params: { tripId: trip.id } });
    } catch (error) {
      console.warn('Failed to create trip:', error);
      setErrorMessage("Couldn't create your trip. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <CreateTripScreen
      destinationQuery={destinationQuery}
      onDestinationQueryChange={setDestinationQuery}
      destinationConfirmed={destinationConfirmed}
      onSelectDestination={(name) => {
        setDestinationQuery(name);
        setDestinationConfirmed(true);
      }}
      onChangeDestination={() => {
        setDestinationQuery('');
        setDestinationConfirmed(false);
        setCountry(null);
      }}
      stops={{ country, onCountryChange: setCountry, extra: extraStops, onExtraChange: setExtraStops, firstNights, onFirstNightsChange: setFirstNights }}
      startDate={startDate}
      onStartDateChange={setStartDate}
      endDate={endDate}
      onEndDateChange={setEndDate}
      budgetAmount={budgetAmount}
      onBudgetAmountChange={setBudgetAmount}
      currency={currency}
      onCurrencyChange={(value) => {
        currencyTouched.current = true;
        setCurrency(value);
      }}
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      submitting={submitting}
      onSubmit={onSubmit}
      onBack={onBack}
    />
  );
}
