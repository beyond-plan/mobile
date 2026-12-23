import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/navigation/AppTabBar';
import { UnderTabsContext } from '@/lib/underTabs';
import { peekPendingInvite } from '@/lib/pendingInvite';
import { useAuth } from '@/lib/supabase/AuthProvider';

/** Tab shell: Home / Trips / Listen / Budget / Profile (Listen added 2026-12-24, user decision). Explore is deferred. */
export default function TabLayout() {
  const { session, initializing } = useAuth();

  if (initializing) return null;
  if (!session) return <Redirect href="/sign-in" />;
  // Signed in after opening an invite link: go back to it (the invite screen then forgets it).
  const pendingInvite = peekPendingInvite();
  if (pendingInvite) return <Redirect href={{ pathname: '/invite/[token]', params: { token: pendingInvite } }} />;

  return (
    <UnderTabsContext.Provider value>
      <Tabs tabBar={(props) => <AppTabBar {...props} />} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="trips" options={{ title: 'Trips' }} />
        <Tabs.Screen name="listen" options={{ title: 'Listen' }} />
        <Tabs.Screen name="budget" options={{ title: 'Budget' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </UnderTabsContext.Provider>
  );
}
