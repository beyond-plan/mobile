import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from './icons';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Divider } from './Divider';
import { Icon } from './Icon';
import { IconWell } from './IconWell';
import { PressableOpacity } from './PressableOpacity';

export type TimelineEntry = {
  key: string;
  /** Display time, e.g. "08:00 AM" (formatting is the caller's job). */
  time: string;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  /** Omit: row and chevron are presentational (no edit/reorder behaviour is approved). */
  onPress?: () => void;
};

type Props = { entries: readonly TimelineEntry[] };

/**
 * Itinerary activity timeline: ivory line and nodes, dark activity rows with icon well, divider,
 * time/title/subtitle and a disclosure chevron. Node/line sizes are PROVISIONAL.
 */
export function Timeline({ entries }: Props) {
  const { nodeSize, lineWidth } = provisional.timeline;
  return (
    <View style={{ gap: spacing.grid }}>
      {entries.map((e, i) => (
        <View key={e.key} className="flex-row items-stretch" style={{ gap: spacing.grid }}>
          <View className="items-center" style={{ width: nodeSize }}>
            <View className={`flex-1 bg-ivory-primary ${i === 0 ? 'opacity-0' : ''}`} style={{ width: lineWidth }} />
            <View className="rounded-full bg-ivory-primary" style={{ width: nodeSize, height: nodeSize }} />
            <View
              className={`flex-1 bg-ivory-primary ${i === entries.length - 1 ? 'opacity-0' : ''}`}
              style={{ width: lineWidth }}
            />
          </View>
          <PressableOpacity
            onPress={e.onPress}
            accessibilityLabel={[e.time, e.title, e.subtitle].filter(Boolean).join(', ')}
            testID={`timeline-${e.key}`}
            className="flex-1 flex-row items-center rounded-card bg-card"
            style={{ padding: spacing.grid * 1.5, gap: spacing.grid * 1.5 }}>
            <IconWell icon={e.icon} surface="onDark" />
            <Divider orientation="vertical" surface="onDark" />
            <View className="flex-1">
              <AppText variant="labelEmphasis">{e.time}</AppText>
              <AppText variant="body">{e.title}</AppText>
              {e.subtitle ? (
                <AppText variant="label" tone="secondary">
                  {e.subtitle}
                </AppText>
              ) : null}
            </View>
            <Icon icon={ChevronRight} />
          </PressableOpacity>
        </View>
      ))}
    </View>
  );
}
