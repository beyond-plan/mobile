import { View } from 'react-native';

import { AnnouncedText, AppText, Avatar, Button, Card, Divider, Icon, PressableOpacity, Screen, SectionHeader, TitleBlock } from '@/components/ui';
import { ChevronRight } from '@/components/ui/icons';
import type { ProfileStats } from '@/data/profileStats';
import { stampsSummary } from '@/data/trailStamps';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

export type ProfileSummary = { name: string; email: string; photoUrl: string | null };

export type ProfileScreenProps = {
  /** Omit while it's loading or couldn't be loaded; everything else on the page still works. */
  profile?: ProfileSummary;
  profileError?: string | null;
  onRetryProfile?: () => void;
  onEditProfile?: () => void;
  /** Trips, places and days away. Left out while loading or if it couldn't be worked out. */
  stats?: ProfileStats | null;
  onSignOut: () => void;
  signingOut: boolean;
  errorMessage: string | null;
  /** Your checklist and files across trips. */
  onOpenMyDocuments?: () => void;
  onOpenEmergencyContact?: () => void;
  onOpenUpiId?: () => void;
  onOpenPassport?: () => void;
  /** Opens Trail Stamps, the countries and cities travelled. */
  onOpenTrailStamps?: () => void;
  /** Plays the intro pages again. */
  onOpenIntro?: () => void;
  onOpenHelp?: () => void;
  onOpenAbout?: () => void;
  /** Opens the privacy policy. */
  onOpenPrivacy?: () => void;
  onOpenCredits?: () => void;
  /** Opens the Delete account screen. */
  onDeleteAccount?: () => void;
};

type Link = { label: string; role: 'link' | 'button'; onPress: () => void; testID: string; negative?: boolean };

/**
 * Profile, scoped 2026-12-06 (Phase 1): photo, name, email and Edit profile; a row of travel numbers; then
 * grouped links (Your travel, Help and about, Account); then Sign out. No approved design exists for the
 * groups or the numbers row: dark cards and section titles from the existing components.
 */
export function ProfileScreen({
  profile,
  profileError,
  onRetryProfile,
  onEditProfile,
  stats,
  onSignOut,
  signingOut,
  errorMessage,
  onOpenMyDocuments,
  onOpenEmergencyContact,
  onOpenUpiId,
  onOpenPassport,
  onOpenTrailStamps,
  onOpenIntro,
  onOpenHelp,
  onOpenAbout,
  onOpenPrivacy,
  onOpenCredits,
  onDeleteAccount,
}: ProfileScreenProps) {
  const link = (label: string, onPress: (() => void) | undefined, testID: string, role: 'link' | 'button' = 'link', negative = false): Link | null =>
    onPress ? { label, role, onPress, testID, negative } : null;

  const groups: { title: string; links: Link[] }[] = [
    {
      title: 'Your travel',
      links: [link('My documents', onOpenMyDocuments, 'profile-my-documents'), link('Emergency info', onOpenEmergencyContact, 'profile-emergency-contact'), link('Passport', onOpenPassport, 'profile-passport'), link('UPI ID', onOpenUpiId, 'profile-upi-id')].filter((l) => l !== null),
    },
    {
      title: 'Help and about',
      links: [
        link('How Tomo works', onOpenIntro, 'profile-intro'),
        link('Help and support', onOpenHelp, 'profile-help'),
        link('About Tomo', onOpenAbout, 'profile-about'),
        link('Privacy policy', onOpenPrivacy, 'profile-privacy'),
        link('Photo credits', onOpenCredits, 'profile-credits'),
      ].filter((l) => l !== null),
    },
    { title: 'Account', links: [link('Delete account', onDeleteAccount, 'profile-delete-account', 'button', true)].filter((l) => l !== null) },
  ].filter((g) => g.links.length > 0);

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

      {stats ? (
        <Card surface="dark" testID="profile-stats">
          <View className="flex-row">
            {[
              { label: stats.trips === 1 ? 'Trip' : 'Trips', value: stats.trips, id: 'trips' },
              { label: stats.countries === 1 ? 'Country' : 'Countries', value: stats.countries, id: 'countries' },
              { label: stats.cities === 1 ? 'City' : 'Cities', value: stats.cities, id: 'cities' },
              { label: 'Days away', value: stats.daysAway, id: 'days' },
            ].map((s) => (
              <View key={s.id} className="flex-1 items-center" accessible accessibilityLabel={`${s.value} ${s.label}`} testID={`profile-stat-${s.id}`}>
                <AppText variant="figure">{String(s.value)}</AppText>
                <AppText variant="caption" tone="secondary">
                  {s.label}
                </AppText>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {stats && onOpenTrailStamps ? (
        <Card surface="dark" onPress={onOpenTrailStamps} accessibilityLabel={`Trail Stamps, ${stampsSummary(stats)}`} testID="profile-trail-stamps">
          <View className="flex-row items-center justify-between" style={{ gap: spacing.grid }}>
            <View className="flex-1" style={{ gap: spacing.grid / 2 }}>
              <AppText variant="heading">Trail Stamps</AppText>
              <AppText variant="label" tone="secondary" testID="profile-trail-stamps-summary">
                {stats.countries === 0 ? 'Your countries and cities will appear here once a trip is over.' : stampsSummary(stats)}
              </AppText>
              {stats.flags.length > 0 ? (
                <AppText variant="heading" aria-hidden testID="profile-trail-stamps-flags">
                  {stats.flags.join(' ')}
                </AppText>
              ) : null}
            </View>
            <Icon icon={ChevronRight} tone="secondaryText" size={provisional.icon.smallSize} />
          </View>
        </Card>
      ) : null}

      {groups.map((group) => (
        <View key={group.title} style={{ gap: spacing.grid }}>
          <SectionHeader title={group.title} />
          <Card surface="dark" style={{ paddingVertical: spacing.grid }}>
            {group.links.map((l, index) => (
              <View key={l.testID}>
                {index > 0 ? <Divider /> : null}
                <PressableOpacity
                  onPress={l.onPress}
                  accessibilityRole={l.role}
                  accessibilityLabel={l.label}
                  testID={l.testID}
                  className="min-h-touch flex-row items-center justify-between">
                  <AppText variant="body" tone={l.negative ? 'negative' : 'white'}>
                    {l.label}
                  </AppText>
                  <Icon icon={ChevronRight} tone="secondaryText" size={provisional.icon.smallSize} />
                </PressableOpacity>
              </View>
            ))}
          </Card>
        </View>
      ))}

      <Button label="Sign out" variant="dark" onPress={onSignOut} loading={signingOut} testID="profile-sign-out" />
    </Screen>
  );
}
