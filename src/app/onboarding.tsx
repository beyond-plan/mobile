import { router } from 'expo-router';

import { ONBOARDING_PAGES } from '@/content/onboarding';
import { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
import { markOnboardingSeen } from '@/lib/onboarding';
import { useAuth } from '@/lib/supabase/AuthProvider';

/** The intro pages: shown once before the first sign-in, and again from Profile. */
export default function OnboardingRoute() {
  const { session } = useAuth();
  const finish = async () => {
    await markOnboardingSeen();
    if (!session) router.replace('/sign-in');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return <OnboardingScreen pages={ONBOARDING_PAGES} onFinish={finish} />;
}
