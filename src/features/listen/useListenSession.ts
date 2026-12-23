import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { silentAudio, type AudioCapture } from './audio';
import { DEFAULT_LISTEN_LANGUAGE, type ListenLanguage } from './languages';
import { createMockProvider } from './mockProvider';
import type { TranslationProvider } from './provider';
import { ListenSession } from './session';

/** Until phase 4 the sample provider stands in; phase 3 replaces `silentAudio`. */
const defaultProvider = () => createMockProvider();

/**
 * Holds one listening session for the Listen tab and ties it to the app: leaving the screen or sending the app to the
 * background stops the microphone and throws the conversation away or pauses it, never leaves it running.
 */
export function useListenSession(options: { audio?: AudioCapture; provider?: () => TranslationProvider } = {}) {
  const [language, setLanguage] = useState<ListenLanguage>(DEFAULT_LISTEN_LANGUAGE);
  const [session] = useState(() => new ListenSession({ audio: options.audio ?? silentAudio, provider: options.provider ?? defaultProvider, targetLanguage: DEFAULT_LISTEN_LANGUAGE.code }));
  useEffect(() => {
    session.setTargetLanguage(language.code);
  }, [session, language]);
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void session.onBackground();
    });
    return () => {
      sub.remove();
      void session.end();
    };
  }, [session]);

  return { snapshot, language, setLanguage, session };
}

