import { useId, type ReactNode } from 'react';
import { Image, Platform, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, radius } from '@/theme/tokens';

// Phones take a list of filters; browsers take CSS text.
const GRAYSCALE = Platform.OS === 'web' ? ('grayscale(1)' as never) : [{ grayscale: 1 }];

type Props = {
  source: ImageSourcePropType;
  /** What the photo shows, for screen readers. */
  imageLabel: string;
  imageTestID?: string;
  height: number;
  width?: number;
  /** Rounded card corners; turn off for a photo that runs to the screen edges. */
  rounded?: boolean;
  /**
   * Black and white (the default). Trip photos pass false for trips that are coming up or under way, so they show in
   * colour (user decision 2026-12-11); past trips stay black and white. Phones older than Android 12 can't apply the
   * filter, so they show colour either way.
   */
  grayscale?: boolean;
  /** Fade into the screen background at the very bottom (edge-to-edge headers). */
  blendIntoBackground?: boolean;
  testID?: string;
  children?: ReactNode;
};

/**
 * A photo with a soft fade from clear to the background colour, so text placed on it stays readable.
 * The fade is the one gradient in the app (redesign, user decision 2026-12-05).
 */
export function PhotoSurface({ source, imageLabel, imageTestID, height, width, rounded = true, grayscale = false, blendIntoBackground, testID, children }: Props) {
  const id = `fade${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View testID={testID} className="overflow-hidden bg-card" style={{ height, width, borderRadius: rounded ? radius.card : 0 }}>
      <Image
        source={source}
        resizeMode="cover"
        accessibilityLabel={imageLabel}
        testID={imageTestID}
        className="absolute inset-0"
        style={grayscale ? { width: '100%', height: '100%', filter: GRAYSCALE } : { width: '100%', height: '100%' }}
      />
      <View aria-hidden pointerEvents="none" className="absolute inset-0">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.background} stopOpacity={0.25} />
              <Stop offset="0.35" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={blendIntoBackground ? 1 : 0.92} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {children}
    </View>
  );
}
