import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, Card, Divider, Icon, IconButton, PressableOpacity, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { Bell, ChevronRight } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type ProfileSummary = { name: string; email: string; photoUrl: string | null };

export type ProfileScreenProps = {
  /** Omit while it's loading or couldn't be loaded; everything else on the page still works. */
  profile?: ProfileSummary;
  profileError?: string | null;
  onRetryProfile?: () => void;
  onEditProfile?: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  errorMessage: string | null;
  /** Opens the privacy policy. */
  onOpenPrivacy?: () => void;
  /** Opens the Delete account screen. */
  onDeleteAccount?: () => void;
};

/**
 * Profile. No approved design exists; the layout was chosen by the user (2026-12-05): a card with
 * photo or initials, name, email and Edit; a card of links; then Sign out.
 */
export function ProfileScreen({
  profile,
  profileError,
  onRetryProfile,
  onEditProfile,
  onSignOut,
  signingOut,
  errorMessage,
  onOpenPrivacy,
  onDeleteAccount,
}: ProfileScreenProps) {
  const links = [
    onOpenPrivacy ? { label: 'Privacy policy', role: 'link' as const, onPress: onOpenPrivacy, testID: 'profile-privacy' } : null,
    onDeleteAccount ? { label: 'Delete account', role: 'button' as const, onPress: onDeleteAccount, testID: 'profile-delete-account' } : null,
  ].filter((link) => link !== null);

  return (
    <Screen
      testID="profile-screen"
      header={<ScreenHeader right={<IconButton icon={Bell} accessibilityLabel="Notifications" unavailable testID="notifications" />} />}>
      <TitleBlock title="Profile" />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="white" testID="profile-sign-out-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {profile ? (
        <Card surface="dark" testID="profile-card">
          <View className="flex-row items-center" style={{ gap: provisional.cardPadding * 0.75 }}>
            <Avatar name={profile.name} photoUrl={profile.photoUrl} testID="profile-avatar" />
            <View className="flex-1">
              <AppText variant="cardHeading">{profile.name}</AppText>
              <AppText variant="caption" tone="secondary">
                {profile.email}
              </AppText>
            </View>
            {onEditProfile ? (
              <AppText variant="labelEmphasis" tone="ivory" onPress={onEditProfile} accessibilityLabel="Edit profile" testID="profile-edit">
                Edit
              </AppText>
            ) : null}
          </View>
        </Card>
      ) : profileError ? (
        <View style={{ gap: spacing.grid }}>
          <AnnouncedText variant="caption" tone="white" testID="profile-load-error">
            {profileError}
          </AnnouncedText>
          {onRetryProfile ? <Button label="Try again" variant="dark" onPress={onRetryProfile} testID="profile-retry" /> : null}
        </View>
      ) : null}

      {links.length > 0 ? (
        <Card surface="dark" style={{ paddingVertical: spacing.grid / 2 }}>
          {links.map((link, index) => (
            <View key={link.testID}>
              {index > 0 ? <Divider /> : null}
              <PressableOpacity
                onPress={link.onPress}
                accessibilityRole={link.role}
                accessibilityLabel={link.label}
                testID={link.testID}
                className="min-h-touch flex-row items-center justify-between">
                <AppText variant="label">{link.label}</AppText>
                <Icon icon={ChevronRight} tone="secondaryText" size={provisional.icon.smallSize} />
              </PressableOpacity>
            </View>
          ))}
        </Card>
      ) : null}

      <Button label="Sign out" variant="dark" onPress={onSignOut} loading={signingOut} testID="profile-sign-out" />
    </Screen>
  );
}
