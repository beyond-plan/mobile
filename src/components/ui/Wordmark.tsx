import { Image, View } from 'react-native';

import { provisional } from '@/theme/provisional';

type Props = {
  /** 'row' for top bars; 'stacked' is the larger version for sign-in. */
  layout?: 'row' | 'stacked';
};

const LOGO = require('../../../assets/images/tomo-logo.png');
/** Trimmed width ÷ height of the logo image. */
const LOGO_RATIO = 1200 / 307;

/**
 * The Tomo logo: the Route Buddy mascot and the name, as one picture (user-supplied artwork, 2026-12-16,
 * replacing the apple-leaf T). Announced to screen readers as one heading, "Tomo".
 */
export function Wordmark({ layout = 'row' }: Props) {
  const height = provisional.logo[layout].height;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Tomo">
      <Image source={LOGO} accessible={false} resizeMode="contain" style={{ width: height * LOGO_RATIO, height }} />
    </View>
  );
}
