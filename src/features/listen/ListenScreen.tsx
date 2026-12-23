import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { AnnouncedText, AppText, Button, Card, Divider, EmptyState, Icon, PressableOpacity, Screen, StatusPill, TitleBlock } from '@/components/ui';
import { Languages, Mic } from '@/components/ui/icons';
import { provisional } from '@/theme/provisional';
import { spacing } from '@/theme/tokens';

import { LISTEN_LANGUAGES, type ListenLanguage } from './languages';
import type { ListenErrorKind } from './provider';
import type { ListenSnapshot } from './session';

export type ListenScreenProps = {
  snapshot: ListenSnapshot;
  language: ListenLanguage;
  onLanguageChange: (language: ListenLanguage) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
  /** After a session ended or failed: back to the start. */
  onNewSession: () => void;
  /** Opens the phone's settings for Tomo (when the microphone was refused). */
  onOpenSettings?: () => void;
};

const ERROR_TEXT: Record<ListenErrorKind, string> = {
  'mic-denied': 'Tomo needs the microphone to listen. You can allow it in your phone’s settings.',
  'mic-unavailable': 'The microphone isn’t available right now. Another app may be using it.',
  offline: 'No internet connection. Connect and try again.',
  provider: 'The translation service isn’t responding. Please try again in a moment.',
  timeout: 'The session timed out. Start listening again to carry on.',
  'unsupported-language': 'That language isn’t supported for translation yet.',
};

/**
 * Tomo Listen, scoped 2026-12-24: point the phone at a conversation and read it translated into your language. One
 * screen with five states (start, listening, paused, ended, error). No approved design exists: existing components
 * (Screen, Card, Button, StatusPill, EmptyState), dark cards for the translated sentences, flagged for review.
 * Translated text only: no original text, no audio, no speaker labels, no history.
 */
export function ListenScreen({ snapshot, language, onLanguageChange, onStart, onPause, onResume, onEnd, onNewSession, onOpenSettings }: ListenScreenProps) {
  const { status, messages, translating, error } = snapshot;
  const [choosing, setChoosing] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Follow the newest message, unless the person has scrolled up to read older ones.
  const atBottom = useRef(true);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 80;
  };
  const scrollProps = {
    onScroll,
    scrollEventThrottle: 100,
    onContentSizeChange: () => {
      if (atBottom.current) scroll.current?.scrollToEnd({ animated: true });
    },
  };

  if (status === 'idle') {
    return (
      <Screen testID="listen-screen" footer={<Button label="Start listening" onPress={onStart} testID="listen-start" />}>
        <TitleBlock title="Tomo Listen" subtitle="Understand conversations around you." />

        <View style={{ gap: spacing.grid }}>
          <AppText variant="labelEmphasis">Translate into</AppText>
          <Card surface="dark" onPress={() => setChoosing((c) => !c)} accessibilityLabel={`Translate into ${language.label}. Change language`} testID="listen-language">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center" style={{ gap: spacing.grid }}>
                <Icon icon={Languages} tone="ivoryPrimary" />
                <AppText variant="body">{language.label}</AppText>
              </View>
              <AppText variant="label" tone="ivory">
                {choosing ? 'Done' : 'Change'}
              </AppText>
            </View>
          </Card>
          {choosing ? (
            <Card surface="dark" style={{ paddingVertical: spacing.grid }} testID="listen-language-list">
              {LISTEN_LANGUAGES.map((l, i) => (
                <View key={l.code}>
                  {i > 0 ? <Divider /> : null}
                  <PressableOpacity
                    onPress={() => {
                      onLanguageChange(l);
                      setChoosing(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={l.label}
                    accessibilityState={{ selected: l.code === language.code }}
                    testID={`listen-language-${l.code}`}
                    className="min-h-touch flex-row items-center justify-between">
                    <AppText variant="body" tone={l.code === language.code ? 'ivory' : 'white'}>
                      {l.label}
                    </AppText>
                    {l.code === language.code ? <AppText variant="label" tone="ivory">Selected</AppText> : null}
                  </PressableOpacity>
                </View>
              ))}
            </Card>
          ) : null}
          <AppText variant="caption" tone="secondary">
            Any spoken language is understood. Tomo translates into these {LISTEN_LANGUAGES.length}.
          </AppText>
        </View>

        <Card surface="dark" testID="listen-privacy">
          <View style={{ gap: spacing.grid }}>
            <AppText variant="heading">Before you start</AppText>
            <AppText variant="label" tone="secondary">
              Hold your phone toward the people talking. Tomo can’t pick out one voice, so noise and overlapping voices can make translations less accurate.
            </AppText>
            <AppText variant="label" tone="secondary">
              Tomo doesn’t record or save any audio or text, and clears the conversation when you end the session. Your audio is sent securely to our translation provider, which may keep it briefly to check for misuse.
            </AppText>
            <AppText variant="label" tone="secondary">
              Use this only where it’s lawful and fair to the people you are listening to.
            </AppText>
          </View>
        </Card>
      </Screen>
    );
  }

  if (status === 'ended') {
    return (
      <Screen testID="listen-screen" growContent footer={<Button label="Start another session" onPress={onNewSession} testID="listen-new" />}>
        <TitleBlock title="Tomo Listen" />
        <View className="flex-1 justify-center">
          <EmptyState icon={Languages} title="Session ended" body="The microphone is off. Nothing was saved, and the conversation has been cleared." testID="listen-ended" />
        </View>
      </Screen>
    );
  }

  if (status === 'error') {
    const kind = error?.kind ?? 'provider';
    return (
      <Screen
        testID="listen-screen"
        growContent
        footer={
          <View style={{ gap: spacing.grid }}>
            {kind === 'mic-denied' && onOpenSettings ? <Button label="Open settings" onPress={onOpenSettings} testID="listen-settings" /> : null}
            <Button label="Try again" variant={kind === 'mic-denied' && onOpenSettings ? 'dark' : 'ivory'} onPress={onStart} testID="listen-retry" />
            <Button label="Back" variant="dark" onPress={onNewSession} testID="listen-back" />
          </View>
        }>
        <TitleBlock title="Tomo Listen" />
        <AnnouncedText variant="body" tone="negative" testID="listen-error">
          {ERROR_TEXT[kind]}
        </AnnouncedText>
        {messages.length > 0 ? (
          <AppText variant="caption" tone="secondary">
            The microphone is off. What was translated so far is shown below until you leave.
          </AppText>
        ) : null}
        <Bubbles messages={messages} />
      </Screen>
    );
  }

  const paused = status === 'paused';
  const connecting = status === 'connecting';
  return (
    <Screen
      testID="listen-screen"
      scrollRef={scroll}
      scrollProps={scrollProps}
      footer={
        <View style={{ gap: spacing.grid }}>
          {paused ? <Button label="Resume listening" onPress={onResume} testID="listen-resume" /> : <Button label="Pause" variant="dark" onPress={onPause} testID="listen-pause" />}
          <Button label="End session" variant={paused ? 'dark' : 'danger'} onPress={onEnd} testID="listen-end" />
        </View>
      }>
      <TitleBlock title="Tomo Listen" />
      <View style={{ gap: spacing.grid }}>
        <View className="flex-row items-center" style={{ gap: spacing.grid }}>
          <StatusPill label={paused ? 'Paused' : connecting ? 'Connecting…' : 'Listening'} tone={paused || connecting ? 'muted' : 'emphasis'} />
          {paused ? null : (
            <View className="flex-row items-center" style={{ gap: spacing.grid / 2 }} accessible accessibilityLabel="Microphone is on" testID="listen-mic-on">
              <Icon icon={Mic} tone="ivoryPrimary" size={provisional.icon.smallSize} />
              <AppText variant="caption" tone="secondary">
                Microphone on
              </AppText>
            </View>
          )}
        </View>
        <AppText variant="label" tone="secondary" testID="listen-direction">
          Any language → {language.label}
        </AppText>
      </View>

      {messages.length === 0 && !translating ? (
        <AppText variant="body" tone="secondary" testID="listen-empty">
          {paused ? 'Nothing translated yet.' : connecting ? 'Getting ready…' : 'Listening. Hold your phone toward the conversation.'}
        </AppText>
      ) : null}
      <Bubbles messages={messages} />
      {translating ? (
        <AppText variant="caption" tone="secondary" accessibilityLiveRegion="polite" testID="listen-translating">
          Translating…
        </AppText>
      ) : null}
    </Screen>
  );
}

function Bubbles({ messages }: { messages: ListenSnapshot['messages'] }) {
  if (messages.length === 0) return null;
  return (
    <View style={{ gap: spacing.grid }} testID="listen-messages">
      {messages.map((m) => (
        <View key={m.id} className="self-start rounded-card bg-card" style={{ maxWidth: '88%', padding: provisional.cardPadding }} testID={`listen-message-${m.id}`}>
          <AppText variant="body">{m.text}</AppText>
        </View>
      ))}
    </View>
  );
}
