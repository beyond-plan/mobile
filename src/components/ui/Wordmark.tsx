import { Text } from 'react-native';

import { provisional } from '@/theme/provisional';

/**
 * VORA wordmark rendered as text (no logo asset exists or may be created). Manrope with restrained
 * letter spacing; size and spacing are PROVISIONAL pending calibration approval.
 */
export function Wordmark() {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="VORA"
      className="font-manrope-semibold text-white"
      style={provisional.wordmark}>
      VORA
    </Text>
  );
}
