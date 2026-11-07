/**
 * SAMPLE DATA — DISPLAY-ONLY HOME SCREEN, UNTIL F7.
 * Values are copied from the approved Home reference screenshot purely for visual review. They are
 * not production data, not product rules and not status definitions. Replace with real data in F7.
 */
import type { HomeScreenProps } from '@/features/home/HomeScreen';

/** Shared sample trip id so the Home Itinerary shortcut can open the sample itinerary. */
export const SAMPLE_NEXT_TRIP_ID = 'sample-switzerland';

export const homeFixture: Omit<HomeScreenProps, 'onOpenItinerary'> = {
  locale: 'en-IN',
  greetingName: 'Sambit',
  upcomingTripCount: 2,
  nextTrip: {
    id: SAMPLE_NEXT_TRIP_ID,
    destination: 'Switzerland',
    dateRange: 'Jun 10 – Jun 20',
    durationLabel: '10 Days',
  },
  trips: [
    {
      id: SAMPLE_NEXT_TRIP_ID,
      destination: 'Switzerland',
      dateRange: 'Jun 10 – Jun 20',
      // Visible label/treatment from the reference only (status rules arrive with F7).
      status: { label: 'Upcoming', tone: 'emphasis' },
    },
    {
      id: 'sample-dubai',
      destination: 'Dubai',
      dateRange: 'Aug 14 – Aug 18',
      status: { label: 'Planning', tone: 'muted' },
    },
  ],
  // ₹1,32,500 spent of ₹2,40,000 (INR minor units), as shown on the reference.
  globalBudget: { actualMinor: 13_250_000, allocatedMinor: 24_000_000, currency: 'INR' },
};
