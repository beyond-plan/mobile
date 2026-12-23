import { useContext, type ComponentRef, type ReactNode, type Ref } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';

import { visibleBanner } from '@/data/appSettings';
import { useAppSettings } from '@/lib/appSettingsStore';
import { describeSavedAt, useStaleSince } from '@/lib/offlineStatus';
import { clearDropped, useDroppedChanges, usePendingChanges } from '@/lib/outboxStatus';
import { UnderTabsContext } from '@/lib/underTabs';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { AnnouncedText } from './AnnouncedText';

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
  /** Space between the screen's top-level blocks. Defaults to the original 16. */
  sectionGap?: number;
  /** No side margins or top inset, so a photo can run to the edges; children add their own margins. */
  edgeToEdge?: boolean;
  /** Lets a screen follow its own scrolling (a chat that keeps its newest message in view). Omit for every other screen. */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  scrollProps?: Pick<ScrollViewProps, 'onScroll' | 'onContentSizeChange' | 'scrollEventThrottle'>;
  children: ReactNode;
  testID?: string;
};

/**
 * Screen shell: #0D0D0D background, 20 dp horizontal margin (approved token), respects the top safe
 * area. The bottom inset is owned by the tab bar shell, which is wired in the screen phase.
 */
export function Screen({ header, footer, growContent, sectionGap = provisional.layout.stack, edgeToEdge = false, scrollRef, scrollProps, children, testID }: Props) {
  const staleSince = useStaleSince();
  const waiting = usePendingChanges().length;
  const dropped = useDroppedChanges();
  const banner = visibleBanner(useAppSettings());
  // Under the tab bar the bar leaves the room; anywhere else the phone's own buttons would sit on top of the content.
  const underTabs = useContext(UnderTabsContext);
  const insets = useContext(SafeAreaInsetsContext);
  const bottomInset = underTabs ? 0 : (insets?.bottom ?? 0);
  const body = (
    <>
      {header ? <View className="px-screen">{header}</View> : null}
      <ScrollView testID="screen-scroll"
        ref={scrollRef}
        {...scrollProps}
        className="flex-1"
        contentContainerClassName={`${edgeToEdge ? '' : 'px-screen'} ${footer ? '' : 'pb-screen'}`}
        contentContainerStyle={{ gap: sectionGap, ...(growContent ? { flexGrow: 1 } : null), ...(!footer && bottomInset > 0 ? { paddingBottom: spacing.screenMargin + bottomInset } : null) }}
        keyboardShouldPersistTaps={footer ? 'handled' : undefined}>
        {banner ? (
          <AnnouncedText variant="caption" tone="ivory" testID="app-banner" className={edgeToEdge ? 'px-screen' : undefined}>
            {banner}
          </AnnouncedText>
        ) : null}
        {staleSince !== null ? (
          <AnnouncedText variant="caption" tone="secondary" testID="offline-notice" className={edgeToEdge ? 'px-screen' : undefined}>
            {`No connection. Showing what was saved ${describeSavedAt(staleSince)}. Ticks and new expenses will send when you’re back online; other changes need a connection.`}
          </AnnouncedText>
        ) : null}
        {waiting > 0 ? (
          <AnnouncedText variant="caption" tone="secondary" testID="pending-notice" className={edgeToEdge ? 'px-screen' : undefined}>
            {`${waiting} ${waiting === 1 ? 'change is' : 'changes are'} waiting to send. ${waiting === 1 ? 'It' : 'They'} will go when you’re back online.`}
          </AnnouncedText>
        ) : null}
        {dropped > 0 ? (
          <AnnouncedText variant="caption" tone="negative" testID="dropped-notice" accessibilityRole="button" accessibilityHint="Dismisses this message" onPress={clearDropped} className={edgeToEdge ? 'px-screen' : undefined}>
            {`${dropped} ${dropped === 1 ? 'change' : 'changes'} made offline couldn’t be saved (for example, the item was removed or you no longer have access). Tap to dismiss.`}
          </AnnouncedText>
        ) : null}
        {children}
      </ScrollView>
      {footer ? (
        <View testID="screen-footer" className="px-screen pb-screen" style={{ paddingTop: provisional.stackGap, ...(bottomInset > 0 ? { paddingBottom: spacing.screenMargin + bottomInset } : null) }}>
          {footer}
        </View>
      ) : null}
    </>
  );

  return (
    <SafeAreaView edges={edgeToEdge ? [] : ['top']} className="flex-1 bg-background" testID={testID}>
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
