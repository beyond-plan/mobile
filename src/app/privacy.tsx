import { router } from 'expo-router';

import { PrivacyPolicyScreen } from '@/features/legal/PrivacyPolicyScreen';

/** Outside the tabs, so it opens signed out too (linked from sign-in and Profile). */
export default function PrivacyRoute() {
  return <PrivacyPolicyScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
