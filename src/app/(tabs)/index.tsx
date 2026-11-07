import { router } from 'expo-router';

import { homeFixture } from '@/__fixtures__/home';
import { HomeScreen } from '@/features/home/HomeScreen';

// Display-only Home with SAMPLE fixture data until F7 wires real data.
export default function HomeRoute() {
  return (
    <HomeScreen
      {...homeFixture}
      onOpenItinerary={(tripId) =>
        // withAnchor puts the Trips list (the Trips stack anchor) beneath the itinerary.
        router.push({ pathname: '/trips/[tripId]/itinerary', params: { tripId } }, { withAnchor: true })
      }
    />
  );
}
