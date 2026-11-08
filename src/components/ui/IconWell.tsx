import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { Icon } from './Icon';

/**
 * Approved F6 colour mapping for off-palette screenshot tones:
 * - on ivory cards: #FAF6EE well, dark icon
 * - on dark cards: #0D0D0D well with #333333 border, white icon
 */
const surfaces = {
  onIvory: { className: 'bg-ivory-secondary', tone: 'darkText' },
  onDark: { className: 'bg-background border border-border', tone: 'white' },
} as const;

type Props = {
  /** Omit for an empty well (e.g. trips without an approved destination image). */
  icon?: LucideIcon;
  surface?: keyof typeof surfaces;
  size?: number;
  iconSize?: number;
};

/** Inset icon surface. Edge length and corner radius are PROVISIONAL. */
export function IconWell({ icon, surface = 'onDark', size = provisional.iconWell, iconSize = provisional.icon.size }: Props) {
  const s = surfaces[surface];
  return (
    <View
      className={`items-center justify-center rounded-xl ${s.className}`}
      style={{ width: size, height: size }}
      aria-hidden>
      {icon ? <Icon icon={icon} tone={s.tone} size={iconSize} /> : null}
    </View>
  );
}
