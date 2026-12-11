import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from './icons';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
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
  /** A plan you aren't part of: hollow dot, quieter text. */
  muted?: boolean;
  /** Shown under the text, e.g. who is going. */
  extra?: ReactNode;
  /** A button on the row's right, in place of the chevron. */
  action?: ReactNode;
  /** A small label above this row, e.g. "Same time". */
  groupLabel?: string;
  /** Added to the row's spoken label. */
  spokenExtra?: string;
};

type Props = { entries: readonly TimelineEntry[] };

/** Itinerary activities down a thin line with an ivory dot each. Node and line sizes are PROVISIONAL. */
export function Timeline({ entries }: Props) {
  const { nodeSize, lineWidth } = provisional.timeline;
  return (
    <View style={{ gap: spacing.grid }}>
      {entries.map((e, i) => (
        <View key={e.key} style={{ gap: spacing.grid / 2 }}>
        {e.groupLabel ? (
          <AppText variant="overline" tone="secondary" style={{ marginLeft: nodeSize + provisional.layout.group }} testID={`timeline-group-${e.key}`}>
            {e.groupLabel}
          </AppText>
        ) : null}
        <View className="flex-row items-stretch" style={{ gap: provisional.layout.group }}>
          <View className="items-center" style={{ width: nodeSize }}>
            <View className={`flex-1 bg-border ${i === 0 ? 'opacity-0' : ''}`} style={{ width: lineWidth }} />
            <View
              className={e.muted ? 'rounded-full border border-secondary' : 'rounded-full bg-ivory-primary'}
              style={{ width: nodeSize, height: nodeSize }}
            />
            <View
              className={`flex-1 bg-border ${i === entries.length - 1 ? 'opacity-0' : ''}`}
              style={{ width: lineWidth }}
            />
          </View>
          <PressableOpacity
            onPress={e.onPress}
            accessibilityLabel={[e.time, e.title, e.subtitle, e.spokenExtra].filter(Boolean).join(', ')}
            testID={`timeline-${e.key}`}
            className="min-h-touch flex-1 flex-row items-center rounded-card bg-card"
            style={{ padding: spacing.grid * 1.5, gap: spacing.grid * 1.5 }}>
            <IconWell icon={e.icon} size={44} iconSize={20} />
            <View className="flex-1" style={{ gap: spacing.grid / 4 }}>
              <AppText variant="overline" tone="ivory">
                {e.time}
              </AppText>
              <AppText variant="labelEmphasis" tone={e.muted ? 'secondary' : undefined}>
                {e.title}
              </AppText>
              {e.subtitle ? (
                <AppText variant="label" tone="secondary">
                  {e.subtitle}
                </AppText>
              ) : null}
              {e.extra}
            </View>
            {e.action ?? <Icon icon={ChevronRight} tone="secondaryText" size={20} />}
          </PressableOpacity>
        </View>
        </View>
      ))}
    </View>
  );
}
