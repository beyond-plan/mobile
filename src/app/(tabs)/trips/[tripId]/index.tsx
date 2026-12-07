import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { AppText, Screen, TitleBlock } from '@/components/ui';
import { assembleTripOverviewProps, fetchTripOverviewData } from '@/data/tripOverview';
import { ErrorScreen, LoadingScreen } from '@/features/common/RouteStatusScreens';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';
import { useCacheKey } from '@/lib/useCacheKey';
import { useFocusLoad } from '@/lib/useFocusLoad';

// No central device-locale wiring exists yet (profiles.locale's "null = device locale" default is
// unimplemented, same as every other screen/test in this app) — 'en-IN' matches every fixture and
// every src/lib test in the codebase today.
const LOCALE = 'en-IN';

// Display-only Trip Overview. SAMPLE fixture trips render exactly as before (unchanged F7 behavior:
// "Keep sample fixtures ... unchanged"). Any other trip id — e.g. one just created by the new
// trip-creation journey — has no fixture, so it's fetched live from Supabase instead.
//
// KNOWN LIMITATION (deferred, same as the sibling itinerary route): with web `output: "static"`,
// this dynamic route has no pre-generated page per trip, so opening /trips/<id> directly on a
// static web host returns 404. In-app navigation works, and native apps are unaffected.
export default function TripOverviewRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const fixture = tripId ? tripOverviewFixtures[tripId] : undefined;

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/trips'));

  if (!tripId) {
    return (
      <Screen testID="trip-overview-no-sample">
        <TitleBlock title="Trip Overview" />
        <AppText variant="label" tone="secondary">
          No trip selected.
        </AppText>
      </Screen>
    );
  }

  if (fixture) {
    return <TripOverviewScreen {...fixture} onBack={onBack} />;
  }

  // `key` forces a fresh mount (and a fresh `loading` state) if tripId ever changes while this
  // component stays rendered, instead of resetting state synchronously inside the effect below.
  return <LiveTripOverview key={tripId} tripId={tripId} onBack={onBack} />;
}

/** A real trip, loaded on every focus so counts update after adding an activity. */
function LiveTripOverview({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const userId = useAuth().session?.user.id;
  const load = useCallback(async () => {
    const data = await fetchTripOverviewData(getSupabaseClient(), tripId, null);
    return { props: assembleTripOverviewProps(data, LOCALE, localIsoDate()), ownerId: data.trip.owner_id };
  }, [tripId]);
  const { state } = useFocusLoad(load, "Couldn't load this trip. Please try again.", useCacheKey(`trip:${tripId}:overview`));

  if (state.status === 'loading') return <LoadingScreen title="Trip Overview" testID="trip-overview-loading" />;
  if (state.status === 'error') {
    return <ErrorScreen title="Trip Overview" message={state.message} actionLabel="Back" onAction={onBack} testID="trip-overview-error" />;
  }

  return (
    <TripOverviewScreen
      {...state.data.props}
      onBack={onBack}
      onEditTrip={
        state.data.ownerId === userId ? () => router.push({ pathname: '/trips/[tripId]/edit', params: { tripId } }) : undefined
      }
      onAddActivity={(kind) => router.push({ pathname: '/trips/[tripId]/activity/new', params: { tripId, kind } })}
      onOpenItinerary={() => router.push({ pathname: '/trips/[tripId]/itinerary', params: { tripId } })}
      onOpenBudget={() => router.push({ pathname: '/trips/[tripId]/budget', params: { tripId } })}
      onOpenChecklist={() => router.push({ pathname: '/trips/[tripId]/checklist', params: { tripId } })}
      onOpenTravellers={() => router.push({ pathname: '/trips/[tripId]/travellers', params: { tripId } })}
      onOpenDocuments={() => router.push({ pathname: '/trips/[tripId]/documents', params: { tripId } })}
      onOpenPhotos={() => router.push({ pathname: '/trips/[tripId]/photos', params: { tripId } })}
      onOpenPolls={() => router.push({ pathname: '/trips/[tripId]/polls', params: { tripId } })}
      onOpenEmergencyCard={() => router.push({ pathname: '/emergency-card', params: { tripId } })}
      onInvite={() => router.push({ pathname: '/trips/[tripId]/invite', params: { tripId } })}
    />
  );
}
