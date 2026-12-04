import { View } from 'react-native';

import { AnnouncedText, AppText, Button, Card, IconButton, IconWell, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell, BriefcaseBusiness } from '@/components/ui/icons';
import type { TripsListItem } from '@/data/trips';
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
 * The Trips tab still has no approved visual reference (see docs/design/mobile/STATUS.md) — this
 * stays a simple screen built only from existing tokens/components, not a new design. Exactly one of
 * four states renders at a time (loading / error / empty / list) — `status` below is computed once so
 * the branches can't overlap, which is what a prior version got wrong (the error message and the
 * empty state briefly showed together). The empty state reuses Card + IconWell (the same "one bounded
 * area" language as Trip Overview's essentials) with `BriefcaseBusiness` — already the Trips tab's own
 * icon, so no new icon was added. The non-empty list below it (destination + date range in a Card) is
 * a minimal placeholder for "trips exist", since no approved trip-list design exists yet either —
 * flagged the same way as the rest of this screen.
 */
export function TripsScreen({ trips, errorMessage, onCreateTrip, onRetry, onJoinTrip, onOpenTrip }: TripsScreenProps) {
  const status: Status = errorMessage ? 'error' : trips === null ? 'loading' : trips.length === 0 ? 'empty' : 'list';
  const joinAction = onJoinTrip ? (
    <AppText variant="label" tone="secondary" onPress={onJoinTrip} accessibilityRole="button" className="text-center" testID="trips-join">
      Join a trip with an invite link
    </AppText>
  ) : null;

  return (
    <Screen
      testID="trips-screen"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" unavailable testID="notifications" />} />}
      growContent={status === 'empty' || status === 'error'}>
      <TitleBlock title="Trips" />

      {status === 'loading' ? (
        <AppText variant="label" tone="secondary" testID="trips-loading">
          Loading…
        </AppText>
      ) : status === 'error' ? (
        <View className="flex-1 items-center justify-center" style={{ gap: spacing.grid }} testID="trips-load-error">
          <AnnouncedText variant="body" tone="secondary" className="text-center" testID="trips-error">
            {errorMessage}
          </AnnouncedText>
          <Button label="Retry" variant="dark" onPress={onRetry} testID="trips-retry" />
        </View>
      ) : status === 'empty' ? (
        <View className="flex-1 justify-center" testID="trips-empty-state">
          <Card>
            <View className="items-center" style={{ gap: spacing.grid }}>
              <IconWell icon={BriefcaseBusiness} surface="onDark" size={provisional.iconWellLarge} />
              <AppText variant="cardHeading" className="text-center">
                No trips yet
              </AppText>
              <AppText variant="label" tone="secondary" className="text-center">
                Create your first trip to start organizing your plans.
              </AppText>
            </View>
            <View style={{ marginTop: spacing.grid, gap: spacing.grid }}>
              <Button label="Create your first trip" onPress={onCreateTrip} testID="trips-create" />
              {joinAction}
            </View>
          </Card>
        </View>
      ) : (
        <>
          <Button label="Create a trip" onPress={onCreateTrip} testID="trips-create" />
          {joinAction}
          <View style={{ gap: spacing.grid }}>
            {(trips ?? []).map((t) => (
              <Card
                key={t.id}
                onPress={onOpenTrip ? () => onOpenTrip(t.id) : undefined}
                accessibilityLabel={onOpenTrip ? `${t.destination}, ${t.dateRange}` : undefined}
                testID={`trips-row-${t.id}`}>
                <AppText variant="cardHeading">{t.destination}</AppText>
                <AppText variant="label" tone="secondary">
                  {t.dateRange}
                </AppText>
              </Card>
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}
