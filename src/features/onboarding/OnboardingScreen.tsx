import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, PhotoSurface, PressableOpacity, Screen } from '@/components/ui';
import type { OnboardingPage } from '@/content/onboarding';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

type Props = {
  pages: readonly OnboardingPage[];
  /** After the last page, or Skip. */
  onFinish: () => void;
};

/** The first-launch intro: one photo, a title and a line per page, with Skip and Next. */
export function OnboardingScreen({ pages, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const page = pages[index];
  const last = index === pages.length - 1;

  return (
    <Screen
      testID="onboarding-screen"
      edgeToEdge
      sectionGap={provisional.layout.stack}
      footer={<Button label={last ? 'Get started' : 'Next'} onPress={last ? onFinish : () => setIndex(index + 1)} testID="onboarding-next" />}>
      <PhotoSurface source={page.photo} imageLabel={page.photoLabel} height={provisional.hero.onboarding} rounded={false} blendIntoBackground>
        <View className="flex-1 items-end" style={{ paddingTop: insets.top + spacing.grid, paddingHorizontal: spacing.screenMargin }}>
          {last ? null : (
            <PressableOpacity onPress={onFinish} accessibilityRole="button" accessibilityLabel="Skip the intro" testID="onboarding-skip" className="min-h-touch min-w-touch items-end justify-center">
              <AppText variant="labelEmphasis">Skip</AppText>
            </PressableOpacity>
          )}
        </View>
      </PhotoSurface>

      <View className="px-screen" style={{ gap: provisional.layout.group }}>
        <View accessible accessibilityLabel={`Page ${index + 1} of ${pages.length}`} className="flex-row" style={{ gap: spacing.grid }}>
          {pages.map((p, i) => (
            <View key={p.key} className={`rounded-full ${i === index ? 'bg-ivory-primary' : 'bg-border'}`} style={{ width: i === index ? 24 : 8, height: 8 }} />
          ))}
        </View>
        <AppText variant="display" accessibilityRole="header" testID="onboarding-title">
          {page.title}
        </AppText>
        <AppText variant="body" tone="secondary" testID="onboarding-body">
          {page.body}
        </AppText>
      </View>
    </Screen>
  );
}
