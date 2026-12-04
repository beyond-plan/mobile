import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { COMING_SOON, comingSoonLabel } from './comingSoon';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

type Props = {
  icon: LucideIcon;
  title: string;
  helper: string;
  /** Whole tile is the target. Omit for a presentational tile. */
  onPress?: () => void;
  /**
   * "Coming soon": the feature isn't built yet. Dimmed, not pressable, disabled for screen readers,
   * and "Coming soon" takes the helper line's place, so the four tiles keep their approved height.
   */
  unavailable?: boolean;
  testID?: string;
};

/**
 * Ivory shortcut tile (Home four-tile group). Title: Inter 600 (emphasised label); helper: Inter 400.
 * Labels never truncate; they wrap and centre. Sizes and padding are PROVISIONAL.
 */
export function ShortcutTile({ icon, title, helper, onPress, unavailable = false, testID }: Props) {
  const p = provisional.shortcutTile;
  const className = 'min-h-touch flex-1 items-center rounded-card bg-ivory-primary';
  const layout = { paddingHorizontal: p.paddingHorizontal, paddingVertical: p.paddingVertical, gap: spacing.grid / 2 };
  const content = (
    <>
      <Icon icon={icon} tone="darkText" />
      <AppText variant="tileTitle" tone="dark" className="text-center">
        {title}
      </AppText>
      <AppText variant="tileHelper" tone="dark" className="text-center" testID={unavailable && testID ? `${testID}-coming-soon` : undefined}>
        {unavailable ? COMING_SOON : helper}
      </AppText>
    </>
  );

  if (unavailable) {
    return (
      <View
        accessible
        accessibilityLabel={comingSoonLabel(title)}
        accessibilityState={{ disabled: true }}
        testID={testID}
        className={className}
        style={[layout, { opacity: provisional.unavailableOpacity }]}>
        {content}
      </View>
    );
  }

  return (
    <PressableOpacity onPress={onPress} accessibilityLabel={`${title}. ${helper}`} testID={testID} className={className} style={layout}>
      {content}
    </PressableOpacity>
  );
}
