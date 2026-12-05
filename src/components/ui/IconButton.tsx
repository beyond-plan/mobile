import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { comingSoonLabel } from './comingSoon';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

const variants = {
  /** Round dark button that stays readable over a photo. */
  floating: { container: 'rounded-full bg-background', tone: 'white' },
  /** Bare icon on the dark background (back, bell, more). */
  plain: { container: '', tone: 'white' },
  /** Ivory circle with dark icon (Next Trip forward affordance on Home). */
  ivory: { container: 'rounded-full bg-ivory-primary', tone: 'darkText' },
  /** Dark circle with white icon (Plan B action on the ivory banner). */
  dark: { container: 'rounded-full bg-dark', tone: 'white' },
} as const;

type Props = {
  icon: LucideIcon;
  /** Required accessible name for icon-only controls. */
  accessibilityLabel: string;
  variant?: keyof typeof variants;
  /** Omit to render a presentational (non-interactive) control. */
  onPress?: () => void;
  /**
   * "Coming soon": the feature isn't built yet. Dimmed, not pressable, and screen readers hear
   * "<label>, coming soon" as disabled. No caption: a header icon has no room (user decision 2026-12-04).
   */
  unavailable?: boolean;
  testID?: string;
};

/** Icon-only control with a 48 dp minimum hit region (approved token). */
export function IconButton({ icon, accessibilityLabel, variant = 'plain', onPress, unavailable = false, testID }: Props) {
  const v = variants[variant];
  const className = `min-h-touch min-w-touch items-center justify-center ${v.container}`;

  if (unavailable) {
    return (
      <View
        accessible
        accessibilityLabel={comingSoonLabel(accessibilityLabel)}
        accessibilityState={{ disabled: true }}
        testID={testID}
        className={className}
        style={{ opacity: provisional.unavailableOpacity }}>
        <Icon icon={icon} tone={v.tone} />
      </View>
    );
  }

  return (
    <PressableOpacity onPress={onPress} accessibilityLabel={accessibilityLabel} testID={testID} className={className}>
      <Icon icon={icon} tone={v.tone} />
    </PressableOpacity>
  );
}
