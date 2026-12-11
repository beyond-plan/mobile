import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';

import { fetchTripEditData, type TripEditSource } from '@/data/tripEditing';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; source: TripEditSource };

/**
 * Loads a trip for the owner-only Edit and Delete screens. Loads once on mount (not on focus), so a
 * background refresh can never overwrite what the owner is typing.
 */
export function OwnedTripLoader({
  tripId,
  title,
  testID,
  children,
}: {
  tripId: string;
  title: string;
  testID: string;
  children: (source: TripEditSource, onBack: () => void) => ReactNode;
}) {
  const { session } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const onBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]', params: { tripId } }));

  useEffect(() => {
    let cancelled = false;
    fetchTripEditData(getSupabaseClient(), tripId)
      .then((source) => {
        if (!cancelled) setState({ status: 'ready', source });
      })
      .catch((error) => {
        console.warn('Failed to load trip for editing:', error);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  if (state.status === 'loading') return <LoadingScreen title={title} testID={`${testID}-loading`} />;
  const notOwner = state.status === 'ready' && state.source.ownerId !== session?.user.id;
  if (state.status === 'error' || notOwner) {
    return (
      <ErrorScreen
        title={title}
        message={notOwner ? "Only the Trail Captain can change or delete this trip." : "Couldn't load this trip."}
        actionLabel="Back"
        onAction={onBack}
        testID={`${testID}-load-error`}
      />
    );
  }
  return children(state.source, onBack);
}
