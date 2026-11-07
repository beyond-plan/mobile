import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';
import { Divider } from './Divider';
import { Icon } from './Icon';

type Props = {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Optional trailing element (Plan B action button, Budget Insight chart glyph). */
  trailing?: ReactNode;
  testID?: string;
};

/**
 * Shared ivory information banner (Itinerary Plan B, Budget Insight). Content variants only; it does
 * not imply automated recommendations or extra behaviour.
 */
export function InsightBanner({ icon, title, body, trailing, testID }: Props) {
  return (
    <View
      testID={testID}
      className="flex-row items-center rounded-card bg-ivory-primary"
      style={{ padding: provisional.cardPadding, gap: provisional.cardPadding }}>
      <Icon icon={icon} tone="darkText" />
      <Divider orientation="vertical" surface="onIvory" />
      <View className="flex-1">
        <AppText variant="cardHeading" tone="dark">
          {title}
        </AppText>
        <AppText variant="label" tone="dark">
          {body}
        </AppText>
      </View>
      {trailing}
    </View>
  );
}
