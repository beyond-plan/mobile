import { router } from 'expo-router';
import { useCallback } from 'react';

import { assembleHomeProps, fetchHomeData } from '@/data/home';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { HomeScreen } from '@/features/home/HomeScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

export default function HomeRoute() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const load = useCallback(async () => {
    const data = await fetchHomeData(getSupabaseClient(), userId!);
    return assembleHomeProps(data, LOCALE, localIsoDate());
  }, [userId]);
  const { state, retry } = useFocusLoad(userId ? load : null, "Couldn't load your trips. Please try again.", useCacheKey(`home`));

  if (state.status === 'loading') return <LoadingScreen title="Home" testID="home-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Home" message={state.message} actionLabel="Try again" onAction={retry} testID="home-error" />;
  }

  // withAnchor puts the Trips list (the Trips stack anchor) beneath each pushed trip screen.
  return (
    <HomeScreen
      {...state.data}
      onOpenItinerary={(tripId) => router.push({ pathname: '/trips/[tripId]/itinerary', params: { tripId } }, { withAnchor: true })}
      onOpenTrip={(tripId) => router.push({ pathname: '/trips/[tripId]', params: { tripId } }, { withAnchor: true })}
      onPlanTrip={() => router.push('/trips/new', { withAnchor: true })}
      onViewAllTrips={() => router.navigate('/trips')}
      onOpenBudget={() => router.navigate('/budget')}
      onOpenProfile={() => router.navigate('/profile')}
      onJoinTrip={() => router.push('/trips/join', { withAnchor: true })}
      onOpenDocuments={(tripId) => router.push({ pathname: '/trips/[tripId]/documents', params: { tripId } }, { withAnchor: true })}
    />
  );
}
