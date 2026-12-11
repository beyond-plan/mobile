import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { itineraryFixtures } from '@/__fixtures__/itinerary';
import { assembleItineraryProps, fetchItineraryData, setActivityChoice } from '@/data/itinerary';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet; 'en-IN' matches every other route.
const LOCALE = 'en-IN';

// Sample fixture trips (kept for visual review against the approved references) render as before;
// every other trip id is fetched live.
//
// KNOWN LIMITATION (deferred): with web `output: "static"`, this dynamic route has no
// pre-generated page per trip, so opening /trips/<id>/itinerary directly on a static web host
// returns 404. In-app navigation works, and native apps are unaffected.
export default function ItineraryRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const fixture = tripId ? itineraryFixtures[tripId] : undefined;

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/trips'));

  if (fixture) return <ItineraryScreen {...fixture} onBack={onBack} />;
  // `key` gives each trip id its own load state.
  return <LiveItinerary key={tripId} tripId={tripId ?? null} onBack={onBack} />;
}

function LiveItinerary({ tripId, onBack }: { tripId: string | null; onBack: () => void }) {
  const userId = useAuth().session?.user.id;
  const load = useCallback(async () => {
    const data = await fetchItineraryData(getSupabaseClient(), tripId!, userId);
    return assembleItineraryProps(data, LOCALE);
  }, [tripId, userId]);
  const { state, retry, refresh } = useFocusLoad(tripId ? load : null, "Couldn't load this itinerary. Please try again.", useCacheKey(`trip:${tripId}:itinerary`));

  if (state.status === 'loading') return <LoadingScreen title="Itinerary" testID="itinerary-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Itinerary" message={state.message} actionLabel="Try again" onAction={retry} testID="itinerary-error" />;
  }
  // Returning here refetches (useFocusLoad), so a saved or deleted activity shows immediately.
  return (
    <ItineraryScreen
      {...state.data}
      onBack={onBack}
      onChoose={async (activityId, going) => {
        await setActivityChoice(getSupabaseClient(), activityId, going);
        refresh();
      }}
      onAddActivity={(isoDate) =>
        router.push({
          pathname: '/trips/[tripId]/activity/new',
          params: isoDate ? { tripId: tripId!, date: isoDate, from: 'itinerary' } : { tripId: tripId!, from: 'itinerary' },
        })
      }
      onOpenActivity={(activityId) => router.push({ pathname: '/trips/[tripId]/activity/[activityId]', params: { tripId: tripId!, activityId } })}
    />
  );
}
