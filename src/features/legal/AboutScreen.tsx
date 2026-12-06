import { View } from 'react-native';

import { AppText, Card, Divider, IconButton, PressableOpacity, Screen, ScreenHeader, TitleBlock, Wordmark } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { spacing } from '@/theme/tokens';

type Props = { version: string; onBack: () => void; onOpenPrivacy: () => void; onOpenCredits?: () => void };

/** The app's name and version, and where the legal pages are. Terms of service are not written yet, so none are linked. */
export function AboutScreen({ version, onBack, onOpenPrivacy, onOpenCredits }: Props) {
  const links = [
    { label: 'Privacy policy', onPress: onOpenPrivacy, testID: 'about-privacy' },
    onOpenCredits ? { label: 'Photo credits', onPress: onOpenCredits, testID: 'about-credits' } : null,
  ].filter((l) => l !== null);
  return (
    <Screen
      testID="about-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="about-back" />} />}>
      <TitleBlock title="About Tomo" subtitle="Tomo: The Travel Partner" />
      <View className="items-center" style={{ gap: spacing.grid }}>
        <Wordmark />
        <AppText variant="label" tone="secondary" testID="about-version">
          {`Version ${version}`}
        </AppText>
      </View>
      <Card surface="dark" style={{ paddingVertical: spacing.grid }}>
        {links.map((link, index) => (
          <View key={link.testID}>
            {index > 0 ? <Divider /> : null}
            <PressableOpacity
              onPress={link.onPress}
              accessibilityRole="link"
              accessibilityLabel={link.label}
              testID={link.testID}
              className="min-h-touch justify-center">
              <AppText variant="body">{link.label}</AppText>
            </PressableOpacity>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
