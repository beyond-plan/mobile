import { View } from 'react-native';

import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { ACCOUNT_DELETION_EFFECTS } from '@/content/accountDeletion';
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
        {ACCOUNT_DELETION_EFFECTS.map((line) => (
          <AppText key={line} variant="body" tone="secondary">
            • {line}
          </AppText>
        ))}
      </View>

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="delete-account-error">
          {errorMessage}
        </AnnouncedText>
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

      <Button label="Delete my account" variant="danger" onPress={onDelete} loading={deleting} disabled={!canDelete} testID="delete-account-submit" />
    </Screen>
  );
}
