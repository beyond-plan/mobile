import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { useFonts } from 'expo-font';
import { ErrorBoundary as RouterErrorBoundary, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import 'react-native-reanimated';

import { LaunchAnimation } from '@/features/common/LaunchAnimation';
import { UpdateGate } from '@/features/common/UpdateGate';
import { AppServices } from '@/lib/AppServices';
import { noteCrash } from '@/lib/errorLog';
import { OutboxRunner } from '@/lib/OutboxRunner';
import { AuthProvider, useAuth } from '@/lib/supabase/AuthProvider';
import { navigationTheme } from '@/theme/navigation';
import { fonts } from '@/theme/tokens';

import '../../global.css';

/** Expo Router's own error screen, after noting what failed. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => noteCrash(props.error), [props.error]);
  return <RouterErrorBoundary {...props} />;
}

export const unstable_settings = {
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Only the approved weights: Manrope 600/700, Inter 400/500/600.
  const [loaded, error] = useFonts({
    [fonts.manropeSemiBold]: Manrope_600SemiBold,
    [fonts.manropeBold]: Manrope_700Bold,
    [fonts.interRegular]: Inter_400Regular,
    [fonts.interMedium]: Inter_500Medium,
    [fonts.interSemiBold]: Inter_600SemiBold,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  if (!loaded) {
    return null;
  }

  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}

function RootLayoutNav() {
  // Splash stays up until the initial session lookup resolves too, so sign-in/tabs never flash.
  const { initializing } = useAuth();
  // The launch animation covers the app for about two seconds; the still splash picture goes once it is drawn.
  const [introDone, setIntroDone] = useState(false);

  if (initializing) {
    return null;
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <AppServices />
      <OutboxRunner />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="invite/[token]" options={{ headerShown: false }} />
        <Stack.Screen name="invite/index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="privacy" options={{ headerShown: false }} />
        <Stack.Screen name="photo-credits" options={{ headerShown: false }} />
        <Stack.Screen name="delete-account" options={{ headerShown: false }} />
        <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
        <Stack.Screen name="my-documents" options={{ headerShown: false }} />
        <Stack.Screen name="emergency-contact" options={{ headerShown: false }} />
        <Stack.Screen name="upi-id" options={{ headerShown: false }} />
        <Stack.Screen name="passport" options={{ headerShown: false }} />
        <Stack.Screen name="trail-stamps" options={{ headerShown: false }} />
        <Stack.Screen name="add-visited-place" options={{ headerShown: false }} />
        <Stack.Screen name="emergency-card" options={{ headerShown: false }} />
        <Stack.Screen name="help" options={{ headerShown: false }} />
        <Stack.Screen name="about" options={{ headerShown: false }} />
        <Stack.Screen name="report-problem" options={{ headerShown: false }} />
      </Stack>
      <UpdateGate />
      {introDone ? null : <LaunchAnimation onReady={() => SplashScreen.hideAsync()} onDone={() => setIntroDone(true)} />}
    </ThemeProvider>
  );
}
