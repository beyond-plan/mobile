import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { validateCreateTripInput, type CreateTripFieldErrors, type CreateTripInput } from '@/data/trips';
import { CURRENCY_LOCKED_MESSAGE, TripUpdateBlockedError, updateTrip, type TripEditSource } from '@/data/tripEditing';
import { getSupabaseClient } from '@/lib/supabase/client';

import { CreateTripScreen } from './CreateTripScreen';
import { OwnedTripLoader } from './OwnedTripLoader';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

export function EditTripContainer({ tripId }: { tripId: string }) {
  return (
    <OwnedTripLoader tripId={tripId} title="Edit trip" testID="edit-trip">
      {(source, onBack) => <EditTripForm source={source} onBack={onBack} />}
    </OwnedTripLoader>
  );
}

function EditTripForm({ source, onBack }: { source: TripEditSource; onBack: () => void }) {
  const [input, setInput] = useState<CreateTripInput>(source.input);
  const [destinationConfirmed, setDestinationConfirmed] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<CreateTripFieldErrors | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Guards a second tap landing before the disabled state has rendered.
  const saving = useRef(false);

  const set = (patch: Partial<CreateTripInput>) => setInput((prev) => ({ ...prev, ...patch }));

  async function onSubmit() {
    if (saving.current) return;
    const values = { ...input, destination: destinationConfirmed ? input.destination : '' };
    const errors = validateCreateTripInput(values);
    setFieldErrors(errors);
    setErrorMessage(null);
    if (errors) return;

    saving.current = true;
    setSubmitting(true);
    try {
      await updateTrip(getSupabaseClient(), source.id, values, LOCALE);
      onBack();
    } catch (error) {
      if (error instanceof TripUpdateBlockedError) {
        setErrorMessage(error.message);
      } else {
        console.warn('Failed to update trip:', error);
        setErrorMessage("Couldn't save your changes. Please try again.");
      }
      saving.current = false;
      setSubmitting(false);
    }
  }

  return (
    <CreateTripScreen
      testID="edit-trip-screen"
      title="Edit trip"
      subtitle="Changes apply to everyone on this trip."
      submitLabel="Save changes"
      currencyLockedMessage={source.hasExpenses ? CURRENCY_LOCKED_MESSAGE : undefined}
      planB={{ value: input.planB ?? '', onChange: (planB) => set({ planB }) }}
      onDeleteTrip={() => router.push({ pathname: '/trips/[tripId]/delete', params: { tripId: source.id } })}
      destinationQuery={input.destination}
      onDestinationQueryChange={(destination) => set({ destination })}
      destinationConfirmed={destinationConfirmed}
      onSelectDestination={(destination) => {
        set({ destination });
        setDestinationConfirmed(true);
      }}
      onChangeDestination={() => {
        set({ destination: '', country: null });
        setDestinationConfirmed(false);
      }}
      stops={{
        country: input.country ?? null,
        onCountryChange: (country) => set({ country }),
        extra: input.extraStops ?? [],
        onExtraChange: (extraStops) => set({ extraStops }),
        firstNights: input.firstNights ?? null,
        onFirstNightsChange: (firstNights) => set({ firstNights }),
      }}
      startDate={input.startDate}
      onStartDateChange={(startDate) => set({ startDate })}
      endDate={input.endDate}
      onEndDateChange={(endDate) => set({ endDate })}
      budgetAmount={input.budgetAmount}
      onBudgetAmountChange={(budgetAmount) => set({ budgetAmount })}
      currency={input.currency}
      onCurrencyChange={(currency) => set({ currency })}
      fieldErrors={fieldErrors}
      errorMessage={errorMessage}
      submitting={submitting}
      onSubmit={onSubmit}
      onBack={onBack}
    />
  );
}
