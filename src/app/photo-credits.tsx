import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { PhotoCreditsScreen } from '@/features/legal/PhotoCreditsScreen';

/** Outside the tabs so it opens from Profile at any time. */
export default function PhotoCreditsRoute() {
  const open = async (url: string) => {
    try {
      if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer');
      else await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      console.warn('Failed to open a photo source:', e);
    }
  };
  return <PhotoCreditsScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} onOpenSource={open} />;
}
