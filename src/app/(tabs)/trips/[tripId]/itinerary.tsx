import { router, useLocalSearchParams } from 'expo-router';

import { itineraryFixtures } from '@/__fixtures__/itinerary';
import { AppText, Screen, TitleBlock } from '@/components/ui';
import { ItineraryScreen } from '@/features/itinerary/ItineraryScreen';

// Display-only Itinerary with SAMPLE fixture data until F7 wires real data.
//
// KNOWN LIMITATION (deferred): with web `output: "static"`, this dynamic route has no
// pre-generated page per trip, so opening /trips/<id>/itinerary directly on a static web host
// returns 404. In-app navigation works, and native apps are unaffected. Resolve with F7 (e.g.
// generateStaticParams from real trip data, or a different web output mode).
export default function ItineraryRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const fixture = tripId ? itineraryFixtures[tripId] : undefined;

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/trips'));

  if (!fixture) {
    // No sample itinerary for this trip id. Empty/error states are undesigned: plain text only.
    return (
      <Screen testID="itinerary-no-sample">
        <TitleBlock title="Itinerary" />
        <AppText variant="label" tone="secondary">
          No sample itinerary for this trip.
        </AppText>
      </Screen>
    );
  }

  return <ItineraryScreen {...fixture} onBack={onBack} />;
}
