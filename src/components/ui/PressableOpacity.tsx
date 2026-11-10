import { useState, type ReactNode } from 'react';
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { provisional } from '@/theme/provisional';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  className?: string;
  /** Static style only. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared pressable for every Prava control. Pressed feedback is opacity only (approved F6 decision).
 *
 * The pressed state is tracked here and applied as a static style: with NativeWind, a Pressable
 * that has a className ignores a function `style` on web, which silently dropped layout styles and
 * pressed feedback. Never pass a style function to a className'd Pressable; use this component.
 *
 * When no onPress is supplied the element renders as a plain View: presentational controls must not
 * imply they work. Focus, disabled, loading and error treatments are intentionally not styled.
 */
export function PressableOpacity({ onPress, onPressIn, onPressOut, children, className, style, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);

  if (!onPress) {
    return (
      <View className={className} style={style} testID={rest.testID}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      onPress={onPress}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      className={className}
      style={[style, pressed ? { opacity: provisional.pressedOpacity } : null]}>
      {children}
    </Pressable>
  );
}
