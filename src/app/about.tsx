import Constants from 'expo-constants';
import { router } from 'expo-router';

import { PHOTO_CREDITS } from '@/content/photoCredits';
import { AboutScreen } from '@/features/legal/AboutScreen';

export default function AboutRoute() {
  return (
    <AboutScreen
      version={Constants.expoConfig?.version ?? '1.0.0'}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      onOpenPrivacy={() => router.push('/privacy')}
      onOpenCredits={PHOTO_CREDITS.length > 0 ? () => router.push('/photo-credits') : undefined}
    />
  );
}
