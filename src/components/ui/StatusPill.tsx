import { View } from 'react-native';

import { provisional } from '@/theme/provisional';

import { AppText } from './AppText';

/**
 * Approved F6 mapping: emphasised pill = ivory with dark text (e.g. "Upcoming"); muted pill =
 * #333333 with white text (e.g. "Planning"). Which status uses which tone is a product decision
 * deferred to F7; callers choose explicitly.
 */
const tones = {
  emphasis: { className: 'bg-ivory-primary', text: 'dark' },
  muted: { className: 'bg-border', text: 'white' },
} as const;

type Props = {
  label: string;
  tone: keyof typeof tones;
};

export function StatusPill({ label, tone }: Props) {
  const t = tones[tone];
  return (
    <View
      className={`self-start rounded-full ${t.className}`}
      style={{ paddingHorizontal: provisional.pill.paddingHorizontal, paddingVertical: provisional.pill.paddingVertical }}>
      <AppText variant="control" tone={t.text}>
        {label}
      </AppText>
    </View>
  );
}
