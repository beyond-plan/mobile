import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, IconButton, Screen, ScreenHeader, TextField, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type EditProfileScreenProps = {
  name: string;
  onNameChange: (value: string) => void;
  nameError: string | null;
  email: string;
  /** The photo as it will be after saving; null shows initials. */
  photoUrl: string | null;
  onChoosePhoto: () => void;
  onRemovePhoto: () => void;
  /** True while a chosen picture is being opened and shrunk. */
  preparingPhoto: boolean;
  saving: boolean;
  errorMessage: string | null;
  onSave: () => void;
  onBack: () => void;
};

/** Edit name and photo. No approved design exists; Create Trip style (user decision 2026-12-05). */
export function EditProfileScreen({
  name,
  onNameChange,
  nameError,
  email,
  photoUrl,
  onChoosePhoto,
  onRemovePhoto,
  preparingPhoto,
  saving,
  errorMessage,
  onSave,
  onBack,
}: EditProfileScreenProps) {
  const busy = saving || preparingPhoto;
  return (
    <Screen
      testID="edit-profile-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={saving ? undefined : onBack} testID="edit-profile-back" />} />}
      footer={<Button label="Save changes" onPress={onSave} loading={saving} disabled={preparingPhoto} radius="full" testID="edit-profile-save" />}>
      <TitleBlock title="Edit profile" subtitle="People on your trips see your name and photo." />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="edit-profile-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <View className="items-center" style={{ gap: spacing.grid }}>
        <Avatar name={name} photoUrl={photoUrl} size={provisional.avatar.largeSize} testID="edit-profile-avatar" />
      </View>
      <Button
        label={photoUrl ? 'Change photo' : 'Add photo'}
        variant="dark"
        onPress={onChoosePhoto}
        loading={preparingPhoto}
        disabled={saving}
        testID="edit-profile-choose-photo"
      />
      {photoUrl ? <Button label="Remove photo" variant="danger" onPress={onRemovePhoto} disabled={busy} testID="edit-profile-remove-photo" /> : null}

      <TextField
        label="Name"
        labelVariant="labelEmphasis"
        labelTone="white"
        placeholder="Your name"
        value={name}
        onChangeText={onNameChange}
        autoCapitalize="words"
        autoComplete="name"
        editable={!saving}
        error={nameError ?? undefined}
        testID="edit-profile-name"
      />

      <View>
        <AppText variant="labelEmphasis">Email</AppText>
        <AppText variant="label" tone="secondary" testID="edit-profile-email">
          {email}
        </AppText>
        <AppText variant="caption" tone="secondary">
          Your sign-in email can&apos;t be changed here.
        </AppText>
      </View>
    </Screen>
  );
}
