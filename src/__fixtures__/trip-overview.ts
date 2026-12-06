/**
 * SAMPLE DATA — DISPLAY-ONLY TRIP OVERVIEW SCREEN, UNTIL F7.
 * Copied from the approved Trip Overview reference screenshot for visual review only. Budget figures
 * reuse the same Switzerland sample trip as the Home and Budget fixtures (₹1,32,500 / ₹2,40,000).
 */
import type { TripOverviewScreenProps } from '@/features/trip-overview/TripOverviewScreen';

import { SAMPLE_NEXT_TRIP_ID } from './home';

type TripOverviewFixture = Omit<TripOverviewScreenProps, 'onBack'>;

const switzerland: TripOverviewFixture = {
  locale: 'en-IN',
  destination: 'Switzerland',
  heroImageSource: require('../../assets/images/switzerland-trip-overview-reference-crop.png'),
  dateRange: 'Jun 10 – Jun 20',
  durationLabel: '10 Days',
  status: { label: 'Upcoming', tone: 'emphasis' },
  essentials: {
    itinerary: { activityCount: 12 },
    budget: { actualMinor: 13_250_000, allocatedMinor: 24_000_000, currency: 'INR' },
    travellers: { memberCount: 4 },
    documents: { itemCount: 6 },
    photos: { albumCount: 2 },
  },
  checklist: { completed: 6, total: 8 },
  weather: { tempC: 12, location: 'Interlaken, CH' },
  planB: {
    title: 'Plan B',
    body: 'In case of bad weather: Visit Glacier Palace or explore Interlaken town.',
  },
};

/** Sample trip overviews by trip id. Unknown ids have no sample overview. */
export const tripOverviewFixtures: Readonly<Record<string, TripOverviewFixture>> = {
  [SAMPLE_NEXT_TRIP_ID]: switzerland,
};
