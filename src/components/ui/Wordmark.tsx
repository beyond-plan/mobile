import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { provisional } from '@/theme/provisional';
import { colors } from '@/theme/tokens';

import { LOGO_PATH, LOGO_VIEWBOX } from './logoMark';

type Props = {
  /** 'row' for top bars; 'stacked' puts a larger mark above the name (sign-in). */
  layout?: 'row' | 'stacked';
};

/**
 * The Tomo logo: a map pin with a T cut out of it, and the name (user decision 2026-12-06). Announced to
 * screen readers as one heading, "Tomo".
 */
export function Wordmark({ layout = 'row' }: Props) {
  const size = provisional.logo[layout];
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Tomo"
      className={`items-center ${layout === 'row' ? 'flex-row' : ''}`}
      style={{ gap: size.gap }}>
      <Svg width={(size.mark * 80) / 95} height={size.mark} viewBox={LOGO_VIEWBOX} aria-hidden>
        {/* Behind the T-shaped hole, so the T stays solid over a photo. */}
        <Circle cx={50} cy={44} r={33} fill={colors.background} />
        <Path d={LOGO_PATH} fill={colors.ivoryPrimary} fillRule="evenodd" />
      </Svg>
      <Text className="font-manrope-bold text-white" style={size.text}>
        Tomo
      </Text>
    </View>
  );
}
