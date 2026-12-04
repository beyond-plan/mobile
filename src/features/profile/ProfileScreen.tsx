import { AnnouncedText, AppText, Button, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell } from '@/components/ui/icons';

export type ProfileScreenProps = {
  onSignOut: () => void;
  signingOut: boolean;
  errorMessage: string | null;
  /** Opens the privacy policy. */
  onOpenPrivacy?: () => void;
  /** Opens the Delete account screen. */
  onDeleteAccount?: () => void;
};

/**
 * Profile has no approved design yet. Its only content: Sign out (approved Phase 1 requirement;
 * placement chosen by the user 2026-12-03), using the existing dark Button, and plain "Privacy
 * policy" and "Delete account" text actions (2026-12-03). Nothing else is invented here.
 */
export function ProfileScreen({ onSignOut, signingOut, errorMessage, onOpenPrivacy, onDeleteAccount }: ProfileScreenProps) {
  return (
    <Screen
      testID="profile-placeholder"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" unavailable testID="notifications" />} />}>
      <TitleBlock title="Profile" subtitle="Placeholder: no approved design yet." />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="profile-sign-out-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      <Button label="Sign out" variant="dark" onPress={onSignOut} loading={signingOut} testID="profile-sign-out" />

      {onOpenPrivacy ? (
        <AppText variant="label" tone="secondary" onPress={onOpenPrivacy} accessibilityRole="link" testID="profile-privacy">
          Privacy policy
        </AppText>
      ) : null}

      {onDeleteAccount ? (
        <AppText variant="label" tone="secondary" onPress={onDeleteAccount} accessibilityRole="button" testID="profile-delete-account">
          Delete account
        </AppText>
      ) : null}
    </Screen>
  );
}
