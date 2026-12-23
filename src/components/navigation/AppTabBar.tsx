import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';

import { TabBar, type TabItem } from '@/components/ui';
import { BriefcaseBusiness, House, Languages, Layers2, UserRound } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';

/** Tabs, in order. Explore is deferred and intentionally absent. Listen was added 2026-12-24 (user decision). */
export const PHASE1_TABS = [
  { key: 'index', label: 'Home', icon: House },
  { key: 'trips', label: 'Trips', icon: BriefcaseBusiness },
  { key: 'listen', label: 'Listen', icon: Languages },
  { key: 'budget', label: 'Budget', icon: Layers2 },
  { key: 'profile', label: 'Profile', icon: UserRound },
] as const satisfies readonly TabItem<string>[];

type TabKey = (typeof PHASE1_TABS)[number]['key'];

/**
 * Adapts Expo Router's JS tab navigator to the Tomo TabBar. Mirrors the default tab bar's press
 * behaviour: emit `tabPress`, then switch tabs unless already focused or prevented.
 * Runs edge to edge, above the bottom safe area.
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
      className="bg-background"
      style={{ paddingBottom: insets.bottom + provisional.tabBarBottomGap }}>
      <TabBar items={PHASE1_TABS} activeKey={focusedName} onSelect={onSelect} />
    </View>
  );
}
