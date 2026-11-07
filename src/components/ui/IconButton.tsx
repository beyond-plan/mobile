import type { LucideIcon } from 'lucide-react-native';

import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

const variants = {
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
  testID?: string;
};

/** Icon-only control with a 48 dp minimum hit region (approved token). */
export function IconButton({ icon, accessibilityLabel, variant = 'plain', onPress, testID }: Props) {
  const v = variants[variant];
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      className={`min-h-touch min-w-touch items-center justify-center ${v.container}`}>
      <Icon icon={icon} tone={v.tone} />
    </PressableOpacity>
  );
}
