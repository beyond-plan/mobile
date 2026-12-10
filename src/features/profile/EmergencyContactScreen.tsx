import { View } from 'react-native';

import { AnnouncedText, AppText, Button, FilterChips, Icon, IconButton, PressableOpacity, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft, Circle, CircleCheck } from '@/components/ui/icons';
import { BLOOD_GROUPS, type BloodGroup, type EmergencyInfoErrors } from '@/data/emergencyContact';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type EmergencyContactScreenProps = {
  name: string;
  phone: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  bloodGroup: BloodGroup | null;
  /** Choosing the chosen one again clears it. */
  onBloodGroupChange: (value: BloodGroup | null) => void;
  medicalNotes: string;
  onMedicalNotesChange: (value: string) => void;
  shareContact: boolean;
  onShareContactChange: (value: boolean) => void;
  shareMedical: boolean;
  onShareMedicalChange: (value: boolean) => void;
  errors: EmergencyInfoErrors;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  /** Opens the emergency card. */
  onShowCard?: () => void;
  /** Opens My documents to add a Health document, which then shows on the emergency card. */
  onAddHealthDocument?: () => void;
  onBack: () => void;
};

function Switch({ label, detail, checked, onChange, disabled, testID }: { label: string; detail: string; checked: boolean; onChange: (v: boolean) => void; disabled: boolean; testID: string }) {
  return (
    <PressableOpacity
      onPress={disabled ? undefined : () => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      testID={testID}
      className="min-h-touch flex-row items-center"
      style={{ gap: provisional.layout.group }}>
      <Icon icon={checked ? CircleCheck : Circle} tone={checked ? 'ivoryPrimary' : 'secondaryText'} size={provisional.icon.size} />
      <View className="flex-1">
        <AppText variant="labelEmphasis">{label}</AppText>
        <AppText variant="caption" tone="secondary">
          {detail}
        </AppText>
      </View>
    </PressableOpacity>
  );
}

/**
 * Who to call, and what responders should know, if something goes wrong on a trip. Private by default; each part
 * can be shared with the people on your trips by turning on its switch. No approved design: existing components.
 */
export function EmergencyContactScreen({
  name,
  phone,
  onNameChange,
  onPhoneChange,
  bloodGroup,
  onBloodGroupChange,
  medicalNotes,
  onMedicalNotesChange,
  shareContact,
  onShareContactChange,
  shareMedical,
  onShareMedicalChange,
  errors,
  saving,
  errorMessage,
  onSave,
  onShowCard,
  onAddHealthDocument,
  onBack,
}: EmergencyContactScreenProps) {
  return (
    <Screen
      testID="emergency-contact-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="emergency-contact-back" />} />}
      footer={<Button label="Save" onPress={onSave} loading={saving} radius="full" testID="emergency-contact-save" />}>
      <TitleBlock title="Emergency info" subtitle="Who to call, and what helpers should know, if something goes wrong on a trip." />
      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="emergency-contact-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {onShowCard ? <Button label="Show emergency card" variant="dark" onPress={onShowCard} disabled={saving} testID="emergency-show-card" /> : null}
      {onAddHealthDocument ? (
        <View style={{ gap: 4 }}>
          <Button label="Add a health document" variant="dark" onPress={onAddHealthDocument} disabled={saving} testID="emergency-add-health" />
          <AppText variant="caption" tone="secondary">
            A prescription or doctor&apos;s letter. It stays private to you and shows on your emergency card.
          </AppText>
        </View>
      ) : null}

      <TextField
        label="Emergency contact name"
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
        label="Emergency contact phone number"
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

      <View style={{ gap: spacing.grid }}>
        <AppText variant="labelEmphasis">Blood group (optional)</AppText>
        <FilterChips
          options={BLOOD_GROUPS.map((g) => ({ key: g, label: g }))}
          value={(bloodGroup ?? '') as BloodGroup}
          onChange={saving ? undefined : (key) => onBloodGroupChange(key === bloodGroup ? null : key)}
          accessibilityLabel="Blood group"
        />
      </View>
      <TextField
        label="Medical notes (optional)"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="Allergies, conditions, medication"
        value={medicalNotes}
        onChangeText={onMedicalNotesChange}
        autoCapitalize="sentences"
        multiline
        editable={!saving}
        error={errors.medicalNotes}
        testID="emergency-contact-notes"
      />

      <View style={{ gap: spacing.grid }}>
        <AppText variant="heading">Share with the people on my trips</AppText>
        <Switch
          label="Share my emergency contact"
          detail="They can see the name and number, and call it."
          checked={shareContact}
          onChange={onShareContactChange}
          disabled={saving}
          testID="emergency-share-contact"
        />
        <Switch
          label="Share my blood group and medical notes"
          detail="They can read them to help you or tell a doctor."
          checked={shareMedical}
          onChange={onShareMedicalChange}
          disabled={saving}
          testID="emergency-share-medical"
        />
        <AppText variant="caption" tone="secondary" testID="emergency-sharing-note">
          Both are off unless you turn them on. Only people on the same trips as you can see what you share, and only while you are on that trip. Turn a switch off any time and it stops at once. Medical details are sensitive, so share only what you are comfortable with. Clear a field to remove it.
        </AppText>
      </View>
    </Screen>
  );
}
