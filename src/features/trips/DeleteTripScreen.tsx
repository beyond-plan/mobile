import { View } from 'react-native';

import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { spacing } from '@/theme/tokens';

export type DeleteTripScreenProps = {
  destination: string;
  /** Members other than the owner. */
  otherTravellerCount: number;
  deleting: boolean;
  errorMessage: string | null;
  onDelete: () => void;
  onBack: () => void;
};

export function tripDeletionEffects(otherTravellerCount: number): string[] {
  const effects = ['The itinerary, expenses, budget and checklist are removed.', 'Uploaded documents are deleted.'];
  if (otherTravellerCount === 1) effects.push('1 other traveller loses access.');
  if (otherTravellerCount > 1) effects.push(`${otherTravellerCount} other travellers lose access.`);
  return effects;
}

/**
 * The second of the two taps that delete a trip (user decision 2026-12-04). No approved design;
 * Create Trip style, like the Delete account screen.
 */
export function DeleteTripScreen({ destination, otherTravellerCount, deleting, errorMessage, onDelete, onBack }: DeleteTripScreenProps) {
  const back = deleting ? undefined : onBack;
  return (
    <Screen
      testID="delete-trip-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={back} testID="delete-trip-back" />} />}>
      <TitleBlock title="Delete trip" subtitle={`Delete your ${destination} trip? This can't be undone.`} />

      <View style={{ gap: spacing.grid }}>
        {tripDeletionEffects(otherTravellerCount).map((line) => (
          <AppText key={line} variant="body" tone="secondary">
            • {line}
          </AppText>
        ))}
      </View>

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="delete-trip-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Button label="Delete trip" variant="danger" onPress={onDelete} loading={deleting} testID="delete-trip-confirm" />
      <Button label="Cancel" variant="dark" onPress={onBack} disabled={deleting} testID="delete-trip-cancel" />
    </Screen>
  );
}
