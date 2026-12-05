import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

type Props = {
  icon: LucideIcon;
  label: string;
  /** The full name for screen readers, when the visible label is shortened. */
  spokenLabel?: string;
  /** Without one the control is presentational. */
  onPress?: () => void;
  testID?: string;
};

/** A round quick action with its label underneath; four sit in a row. */
export function ActionCircle({ icon, label, spokenLabel, onPress, testID }: Props) {
  return (
    <PressableOpacity onPress={onPress} accessibilityLabel={spokenLabel ?? label} testID={testID} className="min-h-touch flex-1 items-center" style={{ gap: spacing.grid }}>
      <View
        className="items-center justify-center rounded-full border border-border bg-card"
        style={{ width: provisional.actionCircle, height: provisional.actionCircle }}>
        <Icon icon={icon} tone="ivoryPrimary" size={22} />
      </View>
      <AppText variant="caption" className="text-center" numberOfLines={2}>
        {label}
      </AppText>
    </PressableOpacity>
  );
}
