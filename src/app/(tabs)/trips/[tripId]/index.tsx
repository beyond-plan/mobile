import { router, useLocalSearchParams } from 'expo-router';

import { tripOverviewFixtures } from '@/__fixtures__/trip-overview';
import { AppText, Screen, TitleBlock } from '@/components/ui';
import { TripOverviewScreen } from '@/features/trip-overview/TripOverviewScreen';

// Display-only Trip Overview with SAMPLE fixture data until F7 wires real data.
//
// KNOWN LIMITATION (deferred, same as the sibling itinerary route): with web `output: "static"`,
// this dynamic route has no pre-generated page per trip, so opening /trips/<id> directly on a
// static web host returns 404. In-app navigation works, and native apps are unaffected.
export default function TripOverviewRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const fixture = tripId ? tripOverviewFixtures[tripId] : undefined;

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/trips'));

  if (!fixture) {
    // No sample trip overview for this trip id. Empty/error states are undesigned: plain text only.
    return (
      <Screen testID="trip-overview-no-sample">
        <TitleBlock title="Trip Overview" />
        <AppText variant="label" tone="secondary">
          No sample trip overview for this trip.
        </AppText>
      </Screen>
    );
  }

  return <TripOverviewScreen {...fixture} onBack={onBack} />;
}
