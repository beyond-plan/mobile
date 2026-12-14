import { Redirect, router } from 'expo-router';
import { useCallback } from 'react';

import { fetchTrailStamps } from '@/data/trailStamps';
import { TrailStampsScreen } from '@/features/profile/TrailStampsScreen';
import { localIsoDate } from '@/lib/tripStatus';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

export default function TrailStampsRoute() {
  const { session, initializing } = useAuth();
  const userId = session?.user.id ?? null;
  const load = useCallback(() => fetchTrailStamps(getSupabaseClient(), localIsoDate()), []);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your Trail Stamps.", useCacheKey('trail-stamps'));

  if (!initializing && !session) return <Redirect href="/sign-in" />;

  const openTrip = (tripId: string) => router.push({ pathname: '/trips/[tripId]', params: { tripId } });
  return (
    <TrailStampsScreen
      data={state.status === 'ready' ? state.data : null}
      errorMessage={state.status === 'error' ? state.message : null}
      onRetry={retry}
      onBack={back}
      onOpenCountry={(ids) => (ids.length === 1 ? openTrip(ids[0]) : router.push('/trips'))}
      onOpenTrip={openTrip}
    />
  );
}
