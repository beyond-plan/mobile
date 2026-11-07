import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { colors, type ColorToken } from '@/theme/tokens';

type Props = {
  /** A Lucide component from docs/design/mobile/icon-mapping.md, e.g. `Wallet`. */
  icon: LucideIcon;
  /** Approved colour token; icon colour is always passed directly from tokens. */
  tone?: ColorToken;
  size?: number;
};

/**
 * Lucide outline icon with token colour, hidden from assistive tech (callers label the control).
 * The wrapper View carries aria-hidden so no RN-only props reach the SVG/DOM on web.
 * Size and stroke width are PROVISIONAL.
 */
export function Icon({ icon: LucideComponent, tone = 'white', size = provisional.icon.size }: Props) {
  return (
    <View aria-hidden>
      <LucideComponent color={colors[tone]} size={size} strokeWidth={provisional.icon.strokeWidth} />
    </View>
  );
}
