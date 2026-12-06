import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import type { EmergencyContactErrors } from '@/data/emergencyContact';

export type EmergencyContactScreenProps = {
  name: string;
  phone: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  errors: EmergencyContactErrors;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onBack: () => void;
};

/** Who to call if something goes wrong. Private to you; leave both empty to remove it. */
export function EmergencyContactScreen({ name, phone, onNameChange, onPhoneChange, errors, saving, errorMessage, onSave, onBack }: EmergencyContactScreenProps) {
  return (
    <Screen
      testID="emergency-contact-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="emergency-contact-back" />} />}
      footer={<Button label="Save" onPress={onSave} loading={saving} radius="full" testID="emergency-contact-save" />}>
      <TitleBlock title="Emergency contact" subtitle="Someone we can show you to call if something goes wrong on a trip." />
      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="emergency-contact-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}
      <TextField
        label="Name"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="Their name"
        value={name}
        onChangeText={onNameChange}
        autoCapitalize="words"
        autoComplete="name"
        editable={!saving}
        error={errors.name}
        testID="emergency-contact-name"
      />
      <TextField
        label="Phone number"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="+91 98765 43210"
        value={phone}
        onChangeText={onPhoneChange}
        keyboardType="phone-pad"
        autoComplete="tel"
        editable={!saving}
        error={errors.phone}
        testID="emergency-contact-phone"
      />
      <AppText variant="caption" tone="secondary">
        Only you can see this. It is not shared with the people on your trips. Clear both fields to remove it.
      </AppText>
    </Screen>
  );
}
