import { useLocalSearchParams } from 'expo-router';

import { EditTripContainer } from '@/features/trips/EditTripContainer';

export default function EditTripRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <EditTripContainer key={tripId} tripId={tripId} />;
}
