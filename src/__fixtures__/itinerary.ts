/**
 * SAMPLE DATA — DISPLAY-ONLY ITINERARY SCREEN, UNTIL F7.
 * Copied from the approved Itinerary reference screenshot for visual review only. Only the selected
 * day in the reference (Tue Jun 10) has activities and day-budget figures; the other days are shown
 * in the selector but no content is invented for them. Day budget values are sample inputs: their
 * production source and per-day budget semantics are deferred to F7 review.
 */
import type { ItineraryScreenProps } from '@/features/itinerary/ItineraryScreen';

import { SAMPLE_NEXT_TRIP_ID } from './home';

type ItineraryFixture = Omit<ItineraryScreenProps, 'onBack'>;

const switzerland: ItineraryFixture = {
  locale: 'en-IN',
  initialDayKey: 'jun-10',
  days: [
    {
      key: 'jun-10',
      weekday: 'Tue',
      date: 'Jun 10',
      budget: { dayBudgetMinor: 1_200_000, remainingMinor: 450_000, spentPercent: 62, currency: 'INR' },
      activities: [
        { id: 'a1', time: '08:00 AM', title: 'Breakfast at the hotel', kind: 'breakfast' },
        { id: 'a2', time: '10:00 AM', title: 'Visit Jungfraujoch', subtitle: 'Top of Europe', kind: 'mountain' },
        { id: 'a3', time: '01:00 PM', title: 'Lunch at Kleine Scheidegg', kind: 'food' },
        { id: 'a4', time: '03:30 PM', title: 'Scenic train to Interlaken', kind: 'train' },
        { id: 'a5', time: '07:00 PM', title: 'Back to hotel & relax', kind: 'hotel' },
      ],
    },
    { key: 'jun-11', weekday: 'Wed', date: 'Jun 11', budget: null, activities: [] },
    { key: 'jun-12', weekday: 'Thu', date: 'Jun 12', budget: null, activities: [] },
    { key: 'jun-13', weekday: 'Fri', date: 'Jun 13', budget: null, activities: [] },
    { key: 'jun-14', weekday: 'Sat', date: 'Jun 14', budget: null, activities: [] },
  ],
  planB: {
    title: 'Plan B',
    body: 'In case of bad weather: Visit Glacier Palace or explore Interlaken town.',
  },
};

/** Sample itineraries by trip id. Unknown ids have no sample itinerary. */
export const itineraryFixtures: Readonly<Record<string, ItineraryFixture>> = {
  [SAMPLE_NEXT_TRIP_ID]: switzerland,
};
