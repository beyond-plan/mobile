import { router, usePathname } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { isOlderVersion } from '@/data/appSettings';
import { UpdateRequiredScreen } from '@/features/common/UpdateRequiredScreen';
import { appVersion } from '@/lib/appInfo';
import { useAppSettings } from '@/lib/appSettingsStore';
import { useAuth } from '@/lib/supabase/AuthProvider';

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.tomo.travel';

/** Covers the app when this version is too old. It sits over the screens so the emergency card can still open. */
export function UpdateGate() {
  const { minVersion } = useAppSettings();
  const { session } = useAuth();
  const pathname = usePathname();
  // The web is always the newest version.
  if (Platform.OS === 'web' || pathname === '/emergency-card' || !isOlderVersion(appVersion(), minVersion)) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID="update-gate">
      <UpdateRequiredScreen
        onUpdate={() => void Linking.openURL(STORE_URL).catch((e) => console.warn('Failed to open the store:', e))}
        onEmergencyCard={session ? () => router.push('/emergency-card') : undefined}
      />
    </View>
  );
}
