import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';

export type UpiIdScreenProps = {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onBack: () => void;
};

/** Your UPI ID, so people you travel with can pay you when you settle up. Leave it empty to remove it. */
export function UpiIdScreen({ value, onChange, error, saving, errorMessage, onSave, onBack }: UpiIdScreenProps) {
  return (
    <Screen
      testID="upi-id-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="upi-id-back" />} />}
      footer={<Button label="Save" onPress={onSave} loading={saving} radius="full" testID="upi-id-save" />}>
      <TitleBlock title="UPI ID" subtitle="So the people you travel with can pay you when you settle up." />
      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="upi-id-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}
      <TextField
        label="UPI ID"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="name@bank"
        value={value}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        editable={!saving}
        error={error}
        testID="upi-id-input"
      />
      <AppText variant="caption" tone="secondary">
        Shown only to people on the same trips as you, and only when they pay you. Tomo never moves money: Pay with UPI opens their own UPI app. Clear the field to remove it.
      </AppText>
    </Screen>
  );
}
