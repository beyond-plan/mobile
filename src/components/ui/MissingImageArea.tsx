import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

type Props = {
  /** What the approved image will show, e.g. "Switzerland destination photo". */
  description: string;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * MISSING ASSET. Area reserved for an approved destination photo that has not been supplied.
 * Renders a plain #1A1A1A surface with no placeholder art, per the F6 decision. Replace with the
 * licensed image once provided; do not crop images from the reference screenshots.
 */
export function MissingImageArea({ description, className, style, testID }: Props) {
  return (
    <View
      testID={testID}
      aria-hidden
      // Kept in the tree so the missing asset is discoverable in tests/reviews.
      nativeID="missing-image-asset"
      accessibilityHint={`Missing asset: ${description}`}
      className={`bg-card ${className ?? ''}`}
      style={style}
    />
  );
}
