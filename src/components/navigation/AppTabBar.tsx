import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { TabBar, type TabItem } from '@/components/ui';
import { BriefcaseBusiness, House, Layers2, UserRound } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';

/** Phase 1 tabs, in order. Explore is deferred and intentionally absent. */
export const PHASE1_TABS = [
  { key: 'index', label: 'Home', icon: House },
  { key: 'trips', label: 'Trips', icon: BriefcaseBusiness },
  { key: 'budget', label: 'Budget', icon: Layers2 },
  { key: 'profile', label: 'Profile', icon: UserRound },
] as const satisfies readonly TabItem<string>[];

type TabKey = (typeof PHASE1_TABS)[number]['key'];

/**
 * Adapts Expo Router's JS tab navigator to the Prava TabBar. Mirrors the default tab bar's press
 * behaviour: emit `tabPress`, then switch tabs unless already focused or prevented.
 * Sits inside the 20 dp screen margin, above the bottom safe area.
 */
export function AppTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const focusedName = state.routes[state.index]?.name as TabKey;
  const keyByName = new Map(state.routes.map((r) => [r.name, r.key]));

  const onSelect = (name: TabKey) => {
    const routeKey = keyByName.get(name);
    if (!routeKey) return;
    const event = emitter.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true });
    if (name !== focusedName && !event.defaultPrevented) navigateToTab(routeKey);
  };

  return (
    <View
      className="bg-background px-screen"
      style={{ paddingTop: provisional.tabBarBottomGap, paddingBottom: insets.bottom + provisional.tabBarBottomGap }}>
      <TabBar items={PHASE1_TABS} activeKey={focusedName} onSelect={onSelect} />
    </View>
  );
}
