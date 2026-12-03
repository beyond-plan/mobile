import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, View } from 'react-native';

import { provisional } from '@/theme/provisional';
import tokens from '@/theme/tokens.json';

import { AppText, type TextTone } from './AppText';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

const variants = {
  ivory: { surfaceClass: 'bg-ivory-primary', textTone: 'dark' as TextTone, spinnerColor: tokens.colors.darkText, iconTone: 'darkText' as const },
  dark: { surfaceClass: 'bg-card border border-border', textTone: 'white' as TextTone, spinnerColor: tokens.colors.white, iconTone: 'white' as const },
} as const;

const radii = {
  /** 18 dp approved card radius — the default for every existing Button. */
  card: 'rounded-card',
  /** Fully rounded pill — only for the approved Create Trip mockup's submit button (2026-11-28). */
  full: 'rounded-full',
} as const;

export type ButtonVariant = keyof typeof variants;

type Props = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Defaults to the approved 18 dp card radius; 'full' matches the Create Trip mockup's pill button. */
  radius?: keyof typeof radii;
  /** Trailing glyph after the label (e.g. the Create Trip mockup's arrow). Omit for a plain label. */
  trailingIcon?: LucideIcon;
  /** Replaces the label with a spinner; also disables the control. */
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * NEW primitive — no approved reference covered interactive buttons when this was first built
 * (sign-in was the first screen that needed one; see docs/design/mobile/STATUS.md). Built only from
 * approved tokens/patterns: ivory or dark+bordered surface (same families as Card), 48 dp touch
 * target, 18 dp radius by default, opacity-only pressed feedback via PressableOpacity. No semantic
 * "disabled" color exists in the token set, so the disabled/loading state is communicated by dimming
 * the whole control, not a new color. `radius`/`trailingIcon` were added for the approved Create Trip
 * mockup (2026-11-28); every existing call site that doesn't pass them renders exactly as before.
 */
export function Button({
  label,
  onPress,
  variant = 'ivory',
  radius = 'card',
  trailingIcon,
  loading = false,
  disabled = false,
  accessibilityLabel,
  testID,
}: Props) {
  const v = variants[variant];
  const inactive = disabled || loading;
  return (
    <PressableOpacity
      onPress={() => {
        if (!inactive) onPress?.();
      }}
      disabled={inactive}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      testID={testID}
      className={`min-h-touch items-center justify-center ${radii[radius]} px-screen ${v.surfaceClass}`}
      style={inactive ? { opacity: provisional.unavailableOpacity } : undefined}>
      {loading ? (
        <ActivityIndicator color={v.spinnerColor} />
      ) : trailingIcon ? (
        <View className="w-full flex-row items-center">
          <View className="flex-1 items-center">
            <AppText variant="control" tone={v.textTone}>
              {label}
            </AppText>
          </View>
          <Icon icon={trailingIcon} tone={v.iconTone} size={provisional.icon.smallSize} />
        </View>
      ) : (
        <AppText variant="control" tone={v.textTone}>
          {label}
        </AppText>
      )}
    </PressableOpacity>
  );
}
