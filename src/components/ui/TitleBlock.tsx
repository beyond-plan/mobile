import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from './AppText';

type Props = {
  title: string;
  /** Plain text or nested AppText (e.g. an ivory-highlighted count on Home). */
  subtitle?: ReactNode;
};

/** Screen title with optional descriptive subtitle (Home, Itinerary, Budget). */
export function TitleBlock({ title, subtitle }: Props) {
  return (
    <View>
      <AppText variant="screenTitle" accessibilityRole="header">
        {title}
      </AppText>
      {subtitle ? <AppText variant="body">{subtitle}</AppText> : null}
    </View>
  );
}
