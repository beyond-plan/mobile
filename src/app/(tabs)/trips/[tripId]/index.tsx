import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { AppText, Button, Screen, TitleBlock } from '@/components/ui';
import { assembleTripOverviewProps, fetchTripOverviewData } from '@/data/tripOverview';
import { TripOverviewScreen, type TripOverviewScreenProps } from '@/features/trip-overview/TripOverviewScreen';
import { getSupabaseClient } from '@/lib/supabase/client';
import { localIsoDate } from '@/lib/tripStatus';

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

type LiveState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; props: Omit<TripOverviewScreenProps, 'onBack'> };

/**
 * Fetches a real trip from Supabase. Code-complete but not yet live-exercised by an automated test —
 * fetchTripOverviewData's own doc comment calls the embedded-resource filters it uses UNVERIFIED
 * without a live project. See docs/product/phase-1-production-readiness.md's Code / Verified-dev /
 * Verified-production distinction: this is Code until a real created trip is actually opened here.
 */
function LiveTripOverview({ tripId, onBack }: { tripId: string; onBack: () => void }) {
  const [state, setState] = useState<LiveState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetchTripOverviewData(getSupabaseClient(), tripId, null)
      .then((data) => {
        if (cancelled) return;
        setState({ status: 'ready', props: assembleTripOverviewProps(data, LOCALE, localIsoDate()) });
      })
      .catch((error) => {
        console.warn('Failed to load trip:', error);
        if (!cancelled) setState({ status: 'error', message: "Couldn't load this trip. Please try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  if (state.status === 'loading') {
    return (
      <Screen testID="trip-overview-loading">
        <TitleBlock title="Trip Overview" />
        <AppText variant="label" tone="secondary">
          Loading…
        </AppText>
      </Screen>
    );
  }

  if (state.status === 'error') {
    return (
      <Screen testID="trip-overview-error">
        <TitleBlock title="Trip Overview" />
        <AppText variant="label" tone="secondary" testID="trip-overview-error-message">
          {state.message}
        </AppText>
        <Button label="Back" variant="dark" onPress={onBack} testID="trip-overview-error-back" />
      </Screen>
    );
  }

  return <TripOverviewScreen {...state.props} onBack={onBack} />;
}
