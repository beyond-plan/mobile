import { useLocalSearchParams } from 'expo-router';

import { DeleteTripContainer } from '@/features/trips/DeleteTripContainer';

export default function DeleteTripRoute() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  return <DeleteTripContainer key={tripId} tripId={tripId} />;
}
