import { View } from 'react-native';

import { AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { DELETE_CONFIRMATION_WORD } from '@/data/account';
import { spacing } from '@/theme/tokens';

export type DeleteAccountScreenProps = {
  confirmation: string;
  onConfirmationChange: (value: string) => void;
  /** True once DELETE is typed. */
  canDelete: boolean;
  deleting: boolean;
  errorMessage: string | null;
  onDelete: () => void;
  onBack: () => void;
};

const WHAT_HAPPENS = [
  'Your account, name and email address are deleted, and you are signed out.',
  'Trips you created that nobody else has joined are deleted, with their itinerary, expenses, checklist and documents.',
  'Trips you created that others have joined are handed to the member who joined first, so they keep them.',
  'Expenses and documents you added to shared trips stay with those trips, without your name.',
  'This can’t be undone.',
];

/**
 * Account deletion (required by the app stores). No approved design; Create Trip style. Typing DELETE
 * enables the final button (user decision 2026-12-03), since this can't be undone.
 */
export function DeleteAccountScreen({ confirmation, onConfirmationChange, canDelete, deleting, errorMessage, onDelete, onBack }: DeleteAccountScreenProps) {
  return (
    <Screen
      testID="delete-account-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={deleting ? undefined : onBack} testID="delete-account-back" />} />}>
      <TitleBlock title="Delete account" subtitle="What happens when you delete your account:" />

      <View style={{ gap: spacing.grid }}>
        {WHAT_HAPPENS.map((line) => (
          <AppText key={line} variant="body" tone="secondary">
            • {line}
          </AppText>
        ))}
      </View>

      {errorMessage ? (
        <AppText variant="caption" tone="white" testID="delete-account-error">
          {errorMessage}
        </AppText>
      ) : null}

      <TextField
        label={`Type ${DELETE_CONFIRMATION_WORD} to confirm`}
        labelVariant="labelEmphasis"
        labelTone="white"
        value={confirmation}
        onChangeText={onConfirmationChange}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!deleting}
        testID="delete-account-confirmation"
      />

      <Button label="Delete my account" variant="dark" onPress={onDelete} loading={deleting} disabled={!canDelete} testID="delete-account-submit" />
    </Screen>
  );
}
