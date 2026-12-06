import type { ImageSourcePropType } from 'react-native';

import { DESTINATION_PHOTOS } from '@/lib/destinationPhotos';

export type OnboardingPage = { key: string; title: string; body: string; photo: ImageSourcePropType; photoLabel: string };

/** The pages shown the first time Jenny opens (and again from Profile). Plain words; edit freely. */
export const ONBOARDING_PAGES: readonly OnboardingPage[] = [
  {
    key: 'plan',
    title: 'Every trip, in one place',
    body: 'Pick a destination, set your dates and budget, and keep the whole plan together.',
    photo: DESTINATION_PHOTOS.Switzerland,
    photoLabel: 'Mountain lake in Switzerland',
  },
  {
    key: 'itinerary',
    title: 'A clear plan for every day',
    body: 'Add flights, stays and activities, then see each day at a glance with a checklist beside it.',
    photo: DESTINATION_PHOTOS.Kyoto,
    photoLabel: 'Shrine gates in Kyoto',
  },
  {
    key: 'budget',
    title: 'Track spending, split costs',
    body: 'Log expenses against your budget, split them with friends and see who owes whom.',
    photo: DESTINATION_PHOTOS.Maldives,
    photoLabel: 'Island in the Maldives',
  },
  {
    key: 'together',
    title: 'Travel together',
    body: 'Invite friends with a link, and keep tickets, visas and bookings where everyone can find them.',
    photo: DESTINATION_PHOTOS.Paris,
    photoLabel: 'The Eiffel Tower in Paris',
  },
];
