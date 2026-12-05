import type { ReactNode } from 'react';
import { View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';

type Props = {
  title: string;
  /** Small capitals above the title. */
  overline?: string;
  /** Plain text or nested AppText. */
  subtitle?: ReactNode;
};

/** Page title with an optional line above and description below. */
export function TitleBlock({ title, overline, subtitle }: Props) {
  return (
    <View style={{ gap: spacing.grid / 2, paddingTop: spacing.grid * 2 }}>
      {overline ? (
        <AppText variant="overline" tone="secondary">
          {overline}
        </AppText>
      ) : null}
      <AppText variant="display" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="body" tone="secondary">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}
