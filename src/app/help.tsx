import { router } from 'expo-router';
import { Linking } from 'react-native';

import { HelpScreen } from '@/features/legal/HelpScreen';

export default function HelpRoute() {
  return (
    <HelpScreen
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      onReportProblem={() => router.push('/report-problem')}
      onEmailSupport={(email) => Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('Tomo support')}`).catch((e) => console.warn('Failed to open mail:', e))}
    />
  );
}
