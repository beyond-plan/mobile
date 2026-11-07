import type { LucideIcon } from 'lucide-react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

type Props = {
  icon: LucideIcon;
  title: string;
  helper: string;
  /** Whole tile is the target. Omit for a presentational tile. */
  onPress?: () => void;
  testID?: string;
};

/**
 * Ivory shortcut tile (Home four-tile group). Title: Inter 600 (emphasised label); helper: Inter 400.
 * Labels never truncate; they wrap and centre. Sizes and padding are PROVISIONAL.
 */
export function ShortcutTile({ icon, title, helper, onPress, testID }: Props) {
  const p = provisional.shortcutTile;
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={`${title}. ${helper}`}
      testID={testID}
      className="min-h-touch flex-1 items-center rounded-card bg-ivory-primary"
      style={{ paddingHorizontal: p.paddingHorizontal, paddingVertical: p.paddingVertical, gap: spacing.grid / 2 }}>
      <Icon icon={icon} tone="darkText" />
      <AppText variant="tileTitle" tone="dark" className="text-center">
        {title}
      </AppText>
      <AppText variant="tileHelper" tone="dark" className="text-center">
        {helper}
      </AppText>
    </PressableOpacity>
  );
}
