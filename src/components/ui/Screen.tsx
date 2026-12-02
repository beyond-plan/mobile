import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { provisional } from '@/theme/provisional';

type Props = {
  /** Fixed header above the scrolling content (e.g. ScreenHeader). */
  header?: ReactNode;
  /**
   * Pinned below the scrollable content, inside the safe area — e.g. a screen's primary submit
   * button, so it sits close to the tab bar instead of leaving empty scroll space above it (Create
   * Trip, 2026-11-28). Omitted entirely when there's no footer, so every existing screen's layout
   * and behavior stay exactly as before. When present, the screen wraps itself in a
   * KeyboardAvoidingView so the footer stays above the keyboard instead of being covered by it.
   */
  footer?: ReactNode;
  /**
   * Lets the scroll content stretch to fill the available space instead of sizing to its own
   * content — e.g. so a simple empty state (Trips, 2026-11-28) can center itself in whatever room is
   * left below a fixed title. Default false keeps every existing screen's top-aligned, auto-height
   * content unchanged.
   */
  growContent?: boolean;
  children: ReactNode;
  testID?: string;
};

/**
 * Screen shell: #0D0D0D background, 20 dp horizontal margin (approved token), respects the top safe
 * area. The bottom inset is owned by the tab bar shell, which is wired in the screen phase.
 */
export function Screen({ header, footer, growContent, children, testID }: Props) {
  const body = (
    <>
      {header ? <View className="px-screen">{header}</View> : null}
      <ScrollView
        className="flex-1"
        contentContainerClassName={`px-screen ${footer ? '' : 'pb-screen'}`}
        contentContainerStyle={{ gap: provisional.stackGap, ...(growContent ? { flexGrow: 1 } : null) }}
        keyboardShouldPersistTaps={footer ? 'handled' : undefined}>
        {children}
      </ScrollView>
      {footer ? (
        <View className="px-screen pb-screen" style={{ paddingTop: provisional.stackGap }}>
          {footer}
        </View>
      ) : null}
    </>
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background" testID={testID}>
      {footer ? (
        <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}
