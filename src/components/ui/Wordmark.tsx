import { Text } from 'react-native';

import { provisional } from '@/theme/provisional';

/**
 * Prava wordmark rendered as text (no logo asset exists or may be created). Manrope with restrained
 * letter spacing; size and spacing are PROVISIONAL pending calibration approval.
 */
export function Wordmark() {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="PRAVA"
      className="font-manrope-semibold text-white"
      style={provisional.wordmark}>
      PRAVA
    </Text>
  );
}
