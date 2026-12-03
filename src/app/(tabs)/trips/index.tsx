import { router } from 'expo-router';

import { TripsScreen } from '@/features/trips/TripsScreen';
import { useTripsList } from '@/features/trips/useTripsList';
import { useAuth } from '@/lib/supabase/AuthProvider';

/**
 * "Create a trip" is the one wired control here — the first F7 core journey (trip creation with
 * owner membership). See docs/product/phase-1-scope-and-success-metrics.md §3a. The empty state
 * (2026-11-28) distinguishes "no trips yet" from a populated list by actually fetching the signed-in
 * user's trips, refetched on every focus — see useTripsList's own doc comment for the live bug
 * (2026-11-29) that fix addresses, and TripsScreen's for why the non-empty list is a minimal,
 * unapproved placeholder rather than a designed Trips screen.
 */
export default function TripsRoute() {
  const { session } = useAuth();
  const { trips, errorMessage, retry } = useTripsList(session?.user.id ?? null);

  return (
    <TripsScreen
      trips={trips}
      errorMessage={errorMessage}
      onCreateTrip={() => router.push('/trips/new')}
      onRetry={retry}
      onJoinTrip={() => router.push('/trips/join')}
      onOpenTrip={(tripId) => router.push({ pathname: '/trips/[tripId]', params: { tripId } })}
    />
  );
}
