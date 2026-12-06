import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, Card, Divider, Icon, PressableOpacity, Screen, TitleBlock } from '@/components/ui';
import { ChevronRight } from '@/components/ui/icons';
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
  /** Plays the intro pages again. */
  onOpenIntro?: () => void;
  /** Opens the privacy policy. */
  onOpenPrivacy?: () => void;
  onOpenCredits?: () => void;
  /** Opens the Delete account screen. */
  onDeleteAccount?: () => void;
};

/**
 * Profile, redesigned 2026-12-05: a centred photo or initials, name, email and Edit profile; a card of
 * links; then Sign out.
 */
export function ProfileScreen({
  profile,
  profileError,
  onRetryProfile,
  onEditProfile,
  onSignOut,
  signingOut,
  errorMessage,
  onOpenIntro,
  onOpenPrivacy,
  onOpenCredits,
  onDeleteAccount,
}: ProfileScreenProps) {
  const links = [
    onOpenIntro ? { label: 'How Tomo works', role: 'link' as const, onPress: onOpenIntro, testID: 'profile-intro' } : null,
    onOpenPrivacy ? { label: 'Privacy policy', role: 'link' as const, onPress: onOpenPrivacy, testID: 'profile-privacy' } : null,
    onOpenCredits ? { label: 'Photo credits', role: 'link' as const, onPress: onOpenCredits, testID: 'profile-credits' } : null,
    onDeleteAccount ? { label: 'Delete account', role: 'button' as const, onPress: onDeleteAccount, testID: 'profile-delete-account' } : null,
  ].filter((link) => link !== null);

  return (
    <Screen testID="profile-screen" sectionGap={provisional.layout.section}>
      <TitleBlock title="Profile" />

      {errorMessage ? (
        <AnnouncedText variant="caption" tone="negative" testID="profile-sign-out-error">
          {errorMessage}
        </AnnouncedText>
      ) : null}

      {profile ? (
        <View className="items-center" style={{ gap: spacing.grid }} testID="profile-card">
          <Avatar name={profile.name} photoUrl={profile.photoUrl} size={provisional.avatar.largeSize} testID="profile-avatar" />
          <View className="items-center">
            <AppText variant="title" className="text-center">
              {profile.name}
            </AppText>
            <AppText variant="label" tone="secondary" className="text-center">
              {profile.email}
            </AppText>
          </View>
          {onEditProfile ? <Button label="Edit profile" variant="dark" onPress={onEditProfile} testID="profile-edit" /> : null}
        </View>
      ) : profileError ? (
        <View style={{ gap: spacing.grid }}>
          <AnnouncedText variant="caption" tone="negative" testID="profile-load-error">
            {profileError}
          </AnnouncedText>
          {onRetryProfile ? <Button label="Try again" variant="dark" onPress={onRetryProfile} testID="profile-retry" /> : null}
        </View>
      ) : null}

      {links.length > 0 ? (
        <Card surface="dark" style={{ paddingVertical: spacing.grid }}>
          {links.map((link, index) => (
            <View key={link.testID}>
              {index > 0 ? <Divider /> : null}
              <PressableOpacity
                onPress={link.onPress}
                accessibilityRole={link.role}
                accessibilityLabel={link.label}
                testID={link.testID}
                className="min-h-touch flex-row items-center justify-between">
                <AppText variant="body" tone={link.testID === 'profile-delete-account' ? 'negative' : 'white'}>
                  {link.label}
                </AppText>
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
