import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { deleteTrip, type TripEditSource } from '@/data/tripEditing';
import { getSupabaseClient } from '@/lib/supabase/client';

import { DeleteTripScreen } from './DeleteTripScreen';
import { OwnedTripLoader } from './OwnedTripLoader';

export function DeleteTripContainer({ tripId }: { tripId: string }) {
  return (
    <OwnedTripLoader tripId={tripId} title="Delete trip" testID="delete-trip">
      {(source, onBack) => <ConfirmDelete source={source} onBack={onBack} />}
    </OwnedTripLoader>
  );
}

function ConfirmDelete({ source, onBack }: { source: TripEditSource; onBack: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const running = useRef(false);

  async function onDelete() {
    if (running.current) return;
    running.current = true;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteTrip(getSupabaseClient(), source.ownerId, source.id);
      // The trip's screens no longer exist, so go back to the list, not one step.
      router.dismissTo('/trips');
    } catch (error) {
      console.warn('Failed to delete trip:', error);
      setErrorMessage("Couldn't delete this trip. Please try again.");
      running.current = false;
      setDeleting(false);
    }
  }

  return (
    <DeleteTripScreen
      destination={source.input.destination}
      otherTravellerCount={source.otherTravellerCount}
      deleting={deleting}
      errorMessage={errorMessage}
      onDelete={onDelete}
      onBack={onBack}
    />
  );
}
