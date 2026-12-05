import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { COMING_SOON, comingSoonLabel } from './comingSoon';
import { IconWell } from './IconWell';
import { PressableOpacity } from './PressableOpacity';

type Props = {
  icon: LucideIcon;
  title: string;
  helper: string;
  /** Whole tile is the target. Omit for a presentational tile. */
  onPress?: () => void;
  /**
   * "Coming soon": the feature isn't built yet. Dimmed, not pressable, disabled for screen readers,
   * and "Coming soon" takes the helper line's place, so the tiles keep the same height.
   */
  unavailable?: boolean;
  testID?: string;
};

/**
 * Dark shortcut card (Home 2 × 2 grid, user decision 2026-12-05): icon well, title, helper line,
 * left-aligned. Title: Inter 600 (emphasised label); helper: Inter 400. Labels never truncate; they
 * wrap. Sizes and padding are PROVISIONAL.
 */
export function ShortcutTile({ icon, title, helper, onPress, unavailable = false, testID }: Props) {
  const p = provisional.shortcutTile;
  const className = 'min-h-touch flex-1 rounded-card bg-card';
  const layout = { padding: p.padding, gap: spacing.grid };
  const content = (
    <>
      <IconWell icon={icon} size={p.iconWell} iconSize={p.iconSize} />
      <View>
        <AppText variant="labelEmphasis">{title}</AppText>
        <AppText variant="caption" tone="secondary" testID={unavailable && testID ? `${testID}-coming-soon` : undefined}>
          {unavailable ? COMING_SOON : helper}
        </AppText>
      </View>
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
