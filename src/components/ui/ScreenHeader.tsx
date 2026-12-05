import type { ReactNode } from 'react';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

type Props = {
  /** Usually the back button. */
  left?: ReactNode;
  /** Usually a more-actions button. */
  right?: ReactNode;
};

/**
 * Top row for pages you navigate into: back on the left, an optional action on the right. The
 * wordmark was removed from here in the redesign (2026-12-05); it shows on Home and sign-in only.
 */
export function ScreenHeader({ left, right }: Props) {
  // Pulls the 48 dp buttons out so their icons line up with the page margin.
  const bleed = provisional.layout.group;
  return (
    <View className="min-h-touch flex-row items-center justify-between" style={{ marginHorizontal: -bleed }}>
      <View className="min-w-touch items-start">{left}</View>
      <View className="min-w-touch items-end">{right}</View>
    </View>
  );
}
