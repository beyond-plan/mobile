import { router, useLocalSearchParams } from 'expo-router';

import { ActivityFormContainer } from '@/features/itinerary/ActivityFormContainer';

/** Edit or delete an itinerary activity; returns to the Itinerary afterwards. */
export default function EditActivityRoute() {
  const { tripId, activityId } = useLocalSearchParams<{ tripId: string; activityId: string }>();
  const onDone = () =>
    router.canGoBack() ? router.back() : router.replace({ pathname: '/trips/[tripId]/itinerary', params: { tripId } });

  return <ActivityFormContainer key={activityId} tripId={tripId} activityId={activityId} onDone={onDone} />;
}
