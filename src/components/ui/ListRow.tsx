import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { IconWell } from './IconWell';
import { PressableOpacity } from './PressableOpacity';
import { ProgressBar } from './ProgressBar';
import { ChevronRight } from './icons';

type Props = {
  icon: LucideIcon;
  title: string;
  detail: string;
  /** A thin bar under the detail, with the figure shown at the right. */
  progress?: { value: number; label: string; over?: boolean };
  /** Without one the row is presentational and shows no chevron. */
  onPress?: () => void;
  testID?: string;
};

/** The standard row inside a grouped card: icon, title, detail, optional progress, chevron. */
export function ListRow({ icon, title, detail, progress, onPress, testID }: Props) {
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={`${title}: ${detail}${progress ? `, ${progress.label}` : ''}`}
      testID={testID}
      className="min-h-touch flex-row items-center"
      style={{ gap: provisional.layout.group, paddingVertical: provisional.layout.group }}>
      <IconWell icon={icon} size={44} iconSize={20} />
      <View className="flex-1" style={{ gap: spacing.grid / 4 }}>
        <AppText variant="labelEmphasis">{title}</AppText>
        <AppText variant="label" tone="secondary">
          {detail}
        </AppText>
        {progress ? (
          <View className="flex-row items-center" style={{ gap: spacing.grid, marginTop: spacing.grid / 2 }}>
            <View className="flex-1">
              <ProgressBar value={progress.value} tone={progress.over ? 'negative' : 'ivory'} accessibilityLabel={`${title}: ${progress.label}`} />
            </View>
            <AppText variant="caption" tone={progress.over ? 'negative' : 'secondary'}>
              {progress.label}
            </AppText>
          </View>
        ) : null}
      </View>
      {onPress ? <Icon icon={ChevronRight} tone="secondaryText" size={20} /> : null}
    </PressableOpacity>
  );
}
