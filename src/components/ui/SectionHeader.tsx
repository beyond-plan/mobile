import { ArrowRight } from './icons';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

type Props = {
  title: string;
  /** e.g. "View All". Presentational unless onAction is supplied. */
  actionLabel?: string;
  onAction?: () => void;
};

/** Section title with optional trailing action (Home and Budget "Your Trips"). */
export function SectionHeader({ title, actionLabel, onAction }: Props) {
  return (
    <View className="flex-row items-center justify-between">
      <AppText variant="sectionHeading" accessibilityRole="header">
        {title}
      </AppText>
      {actionLabel ? (
        <PressableOpacity
          onPress={onAction}
          accessibilityLabel={actionLabel}
          className="min-h-touch flex-row items-center gap-2">
          <AppText variant="control">{actionLabel}</AppText>
          <Icon icon={ArrowRight} size={provisional.icon.smallSize} />
        </PressableOpacity>
      ) : null}
    </View>
  );
}
