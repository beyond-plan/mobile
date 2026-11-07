import { Tabs } from 'expo-router';

import { useClientOnlyValue } from '@/hooks/useClientOnlyValue';

// Temporary single-tab shell. F8 replaces this with Home, Trips, Budget and Profile.
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        // Disable the static render of the header on web to prevent a hydration error.
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
    </Tabs>
  );
}
