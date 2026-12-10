import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableOpacity } from './PressableOpacity';

export type TabItem<K extends string> = { key: K; label: string; icon: LucideIcon };

type Props<K extends string> = {
  items: readonly TabItem<K>[];
  activeKey: K;
  onSelect: (key: K) => void;
};

/**
 * Phase 1 bottom navigation (Home / Trips / Budget / Profile; Explore deferred). Redesigned
 * 2026-12-05: a flat bar with a top rule. Refined 2026-12-10 (the solid ivory pill looked heavy): the
 * active tab has a short ivory marker on the rule, a soft card-coloured pill behind an ivory icon, and
 * a white label; inactive tabs are grey. Labels always visible; 48 dp minimum hit region.
 */
export function TabBar<K extends string>({ items, activeKey, onSelect }: Props<K>) {
  return (
    <View accessibilityRole="tablist" className="flex-row border-t border-border bg-background">
      {items.map((t) => {
        const active = t.key === activeKey;
        return (
          <PressableOpacity
            key={t.key}
            accessibilityRole="tab"
            aria-selected={active}
            accessibilityLabel={t.label}
            onPress={() => onSelect(t.key)}
            testID={`tab-${t.key}`}
            className="min-h-touch flex-1 items-center justify-center"
            style={{ gap: spacing.grid / 2, paddingTop: spacing.grid }}>
            {active ? <View className="bg-ivory-primary" style={provisional.tabMarker} testID={`tab-marker-${t.key}`} /> : null}
            <View className={`items-center justify-center rounded-full ${active ? 'bg-card' : ''}`} style={provisional.tabIndicator}>
              <Icon icon={t.icon} tone={active ? 'ivoryPrimary' : 'secondaryText'} size={22} />
            </View>
            <AppText variant={active ? 'labelEmphasis' : 'caption'} tone={active ? 'white' : 'secondary'}>
              {t.label}
            </AppText>
          </PressableOpacity>
        );
      })}
    </View>
  );
}
