import { View } from 'react-native';

import { AnnouncedText, AppText, Button, EmptyState, PhotoSurface, PressableOpacity, Screen, TitleBlock } from '@/components/ui';
import { BriefcaseBusiness } from '@/components/ui/icons';
import type { TripsListItem } from '@/data/trips';
import { Placeholders } from '@/features/common/RouteStatusScreens';
import { destinationPhoto } from '@/lib/destinationPhotos';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type TripsScreenProps = {
  /** null while loading; a (possibly empty) list once loaded successfully. */
  trips: readonly TripsListItem[] | null;
  /** Set only when the load itself failed — mutually exclusive with every other state below. */
  errorMessage: string | null;
  onCreateTrip: () => void;
  onRetry: () => void;
  /** "Join a trip with an invite link" (pasting a shared link). */
  onJoinTrip?: () => void;
  /** Each trip row opens that trip. */
  onOpenTrip?: (tripId: string) => void;
};

type Status = 'loading' | 'error' | 'empty' | 'list';

/**
 * The Trips tab, redesigned 2026-12-05: a photo card per trip with "Create a trip" pinned at the
 * bottom. Exactly one of four states renders at a time (loading / error / empty / list); `status` is
 * computed once so the branches can't overlap.
 */
export function TripsScreen({ trips, errorMessage, onCreateTrip, onRetry, onJoinTrip, onOpenTrip }: TripsScreenProps) {
  const status: Status = errorMessage ? 'error' : trips === null ? 'loading' : trips.length === 0 ? 'empty' : 'list';
  const joinAction = onJoinTrip ? (
    <AppText variant="labelEmphasis" tone="ivory" onPress={onJoinTrip} accessibilityRole="button" className="text-center" testID="trips-join">
      Join a trip with an invite link
    </AppText>
  ) : null;
  const count = trips?.length ?? 0;

  return (
    <Screen
      testID="trips-screen"
      growContent={status === 'empty' || status === 'error'}
      footer={
        status === 'list' ? (
          <View style={{ gap: spacing.grid / 2 }}>
            <Button label="Create a trip" onPress={onCreateTrip} testID="trips-create" />
            {joinAction}
          </View>
        ) : undefined
      }>
      <TitleBlock title="Trips" overline={status === 'list' ? `${count} ${count === 1 ? 'trip' : 'trips'}` : undefined} />

      {status === 'loading' ? (
        <View style={{ gap: spacing.grid }}>
          <AppText variant="label" tone="secondary" testID="trips-loading">
            Loading…
          </AppText>
          <Placeholders />
        </View>
      ) : status === 'error' ? (
        <View className="flex-1 items-center justify-center" style={{ gap: provisional.layout.group }} testID="trips-load-error">
          <AnnouncedText variant="body" tone="secondary" className="text-center" testID="trips-error">
            {errorMessage}
          </AnnouncedText>
          <Button label="Retry" variant="dark" onPress={onRetry} testID="trips-retry" />
        </View>
      ) : status === 'empty' ? (
        <View className="flex-1 justify-center" testID="trips-empty-state">
          <EmptyState icon={BriefcaseBusiness} title="No trips yet" body="Create your first trip to start organizing your plans.">
            <Button label="Create your first trip" onPress={onCreateTrip} testID="trips-create" />
            {joinAction}
          </EmptyState>
        </View>
      ) : (
        <View style={{ gap: provisional.layout.group }}>
          {(trips ?? []).map((t) => (
            <TripCard key={t.id} trip={t} onPress={onOpenTrip ? () => onOpenTrip(t.id) : undefined} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function TripCard({ trip, onPress }: { trip: TripsListItem; onPress?: () => void }) {
  const photo = destinationPhoto(trip.destination);
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={onPress ? `${trip.title ?? trip.destination}, ${trip.dateRange}` : undefined}
      testID={`trips-row-${trip.id}`}>
      <PhotoSurface source={photo.source} imageLabel={photo.label} height={provisional.hero.listCard} grayscale={trip.past === true}>
        <View className="flex-1 justify-end" style={{ padding: spacing.screenMargin }}>
          <AppText variant="title" numberOfLines={1}>
            {trip.title ?? trip.destination}
          </AppText>
          <AppText variant="label">{trip.dateRange}</AppText>
        </View>
      </PhotoSurface>
    </PressableOpacity>
  );
}
