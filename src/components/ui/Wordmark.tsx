import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { provisional } from '@/theme/provisional';
import { colors } from '@/theme/tokens';

import { PAW_PIN_PATH, PAW_PIN_VIEWBOX } from './pawPin';

type Props = {
  /** 'row' for top bars; 'stacked' puts a larger mark above the name (sign-in). */
  layout?: 'row' | 'stacked';
};

/**
 * The Jenny logo: the paw pin and the name (user decision 2026-12-05; the app is named in memory of
 * the owner's dog, Jenny). Announced to screen readers as one heading, "Jenny".
 */
export function Wordmark({ layout = 'row' }: Props) {
  const size = provisional.logo[layout];
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Jenny"
      className={`items-center ${layout === 'row' ? 'flex-row' : ''}`}
      style={{ gap: size.gap }}>
      <Svg width={(size.mark * 80) / 95} height={size.mark} viewBox={PAW_PIN_VIEWBOX} aria-hidden>
        {/* Behind the paw-shaped hole, so the paw stays solid over a photo. */}
        <Circle cx={50} cy={43} r={29} fill={colors.background} />
        <Path d={PAW_PIN_PATH} fill={colors.ivoryPrimary} fillRule="evenodd" />
      </Svg>
      <Text className="font-manrope-bold text-white" style={size.text}>
        Jenny
      </Text>
    </View>
  );
}
