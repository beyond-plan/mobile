import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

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
 * Phase 1 bottom navigation (Home / Trips / Budget / Profile; Explore deferred). Active tab: ivory
 * surface with dark icon and label; inactive: transparent with white icon and label. Labels always
 * visible (Inter 500); 48 dp minimum hit region. Bar height/padding are PROVISIONAL. Wiring to Expo
 * Router's Tabs happens in the screen phase.
 */
export function TabBar<K extends string>({ items, activeKey, onSelect }: Props<K>) {
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row rounded-card border border-border bg-card"
      style={{ padding: spacing.grid, gap: spacing.grid / 2 }}>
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
            className={`min-h-touch flex-1 items-center justify-center rounded-card ${active ? 'bg-ivory-primary' : ''}`}
            style={{ paddingVertical: spacing.grid }}>
            <Icon icon={t.icon} tone={active ? 'darkText' : 'white'} />
            <AppText variant="control" tone={active ? 'dark' : 'white'}>
              {t.label}
            </AppText>
          </PressableOpacity>
        );
      })}
    </View>
  );
}
