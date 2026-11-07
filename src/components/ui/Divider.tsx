import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

/** Approved F6 mapping: dividers on ivory use #A5A5A5; on dark surfaces use #333333. */
const surfaces = {
  onIvory: 'bg-secondary',
  onDark: 'bg-border',
} as const;

type Props = {
  orientation?: 'horizontal' | 'vertical';
  surface?: keyof typeof surfaces;
};

/** Thickness is PROVISIONAL. */
export function Divider({ orientation = 'horizontal', surface = 'onDark' }: Props) {
  const t = provisional.divider.thickness;
  return (
    <View
      className={`${surfaces[surface]} ${orientation === 'vertical' ? 'self-stretch' : 'w-full'}`}
      style={orientation === 'vertical' ? { width: t } : { height: t }}
      aria-hidden
    />
  );
}
