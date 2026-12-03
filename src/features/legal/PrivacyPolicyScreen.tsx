import { View } from 'react-native';

import { AppText, IconButton, Screen, ScreenHeader, TitleBlock } from '@/components/ui';
import { ArrowLeft } from '@/components/ui/icons';
import { PRIVACY_POLICY, PRIVACY_POLICY_EFFECTIVE, PRIVACY_POLICY_TITLE, type PolicySection } from '@/content/privacyPolicy';
import { spacing } from '@/theme/tokens';

/** Renders src/content/privacyPolicy.ts. No approved design; plain title block and text only. */
export function PrivacyPolicyScreen({ onBack, sections = PRIVACY_POLICY }: { onBack: () => void; sections?: readonly PolicySection[] }) {
  return (
    <Screen
      testID="privacy-screen"
      header={<ScreenHeader left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={onBack} testID="privacy-back" />} />}>
      <TitleBlock title={PRIVACY_POLICY_TITLE} subtitle={PRIVACY_POLICY_EFFECTIVE} />
      {sections.map((section) => (
        <View key={section.heading} style={{ gap: spacing.grid }}>
          <AppText variant="sectionHeading" accessibilityRole="header">
            {section.heading}
          </AppText>
          {section.paragraphs.map((p) => (
            <AppText key={p} variant="body" tone="secondary">
              {p}
            </AppText>
          ))}
        </View>
      ))}
    </Screen>
  );
}
