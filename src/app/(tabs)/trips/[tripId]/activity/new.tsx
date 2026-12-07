import { router, useLocalSearchParams } from 'expo-router';

import { isActivityKind } from '@/data/itinerary';
import { ActivityFormContainer } from '@/features/itinerary/ActivityFormContainer';

/**
 * Add an itinerary activity. Params: `kind` (preselects the type, e.g. from Trip Overview's Add
 * Flight), `date` (YYYY-MM-DD, the Itinerary's selected day) and `from=itinerary` when opened from
 * the Itinerary, which then just goes back to it after saving. `title` pre-fills the name (a poll's winner).
 */
export default function NewActivityRoute() {
  const { tripId, kind, date, from, title } = useLocalSearchParams<{ tripId: string; kind?: string; date?: string; from?: string; title?: string }>();

  // From Trip Overview, show the itinerary the activity was added to instead of returning to Overview.
  const onDone = () =>
    from === 'itinerary' ? router.back() : router.replace({ pathname: '/trips/[tripId]/itinerary', params: { tripId } });

  return (
    <ActivityFormContainer
      key={tripId}
      tripId={tripId}
      activityId={null}
      initialKind={isActivityKind(kind) ? kind : undefined}
      initialDate={date}
      initialTitle={title}
      onDone={onDone}
    />
  );
}
