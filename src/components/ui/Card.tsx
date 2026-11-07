import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { provisional } from '@/theme/provisional';

import { PressableOpacity } from './PressableOpacity';

const surfaces = {
  ivory: 'bg-ivory-primary',
  ivorySecondary: 'bg-ivory-secondary',
  dark: 'bg-card',
} as const;

export type CardSurface = keyof typeof surfaces;

type Props = {
  surface?: CardSurface;
  /** 1 dp #333333 border, only where the reference shows one. */
  bordered?: boolean;
  /** Omit for a presentational card. */
  onPress?: () => void;
  accessibilityLabel?: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  testID?: string;
};

/** Matte card: approved 18 dp radius, no shadow. Inner padding is PROVISIONAL. */
export function Card({
  surface = 'dark',
  bordered,
  onPress,
  accessibilityLabel,
  className,
  style,
  children,
  testID,
}: Props) {
  return (
    <PressableOpacity
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      className={`rounded-card ${surfaces[surface]} ${bordered ? 'border border-border' : ''} ${className ?? ''}`}
      style={[{ padding: provisional.cardPadding }, style]}>
      {children}
    </PressableOpacity>
  );
}
