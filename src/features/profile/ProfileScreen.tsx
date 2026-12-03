import { AppText, Button, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell } from '@/components/ui/icons';

export type ProfileScreenProps = {
  onSignOut: () => void;
  signingOut: boolean;
  errorMessage: string | null;
};

/**
 * Profile has no approved design yet. The only content is Sign out (approved Phase 1 requirement;
 * placement on Profile chosen by the user 2026-12-03), using the existing dark Button. Nothing else is
 * invented here.
 */
export function ProfileScreen({ onSignOut, signingOut, errorMessage }: ProfileScreenProps) {
  return (
    <Screen
      testID="profile-placeholder"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" />} />}>
      <TitleBlock title="Profile" subtitle="Placeholder: no approved design yet." />

      {errorMessage ? (
        <AppText variant="caption" tone="white" testID="profile-sign-out-error">
          {errorMessage}
        </AppText>
      ) : null}

      <Button label="Sign out" variant="dark" onPress={onSignOut} loading={signingOut} testID="profile-sign-out" />
    </Screen>
  );
}
