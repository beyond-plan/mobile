import type { ProviderHandlers, TranslationProvider } from './provider';

const SAMPLE = [
  'Excuse me, where is the nearest station? ',
  'It is two blocks that way, on the left. ',
  'Thank you so much. Is it far to walk? ',
  'About ten minutes, and the road is quiet. ',
];

/**
 * Sample translations for trying the screens before the real provider is connected (phase 4). Sends one word at a
 * time on a timer, like the real one sends fragments. It never touches the network.
 */
export function createMockProvider(intervalMs = 280): TranslationProvider {
  let timer: ReturnType<typeof setInterval> | null = null;
  let words: string[] = [];
  let index = 0;
  let line = 0;
  return {
    async connect(_language: string, handlers: ProviderHandlers) {
      words = [];
      timer = setInterval(() => {
        if (index >= words.length) {
          words = SAMPLE[line % SAMPLE.length].split(/(?<= )/);
          line += 1;
          index = 0;
        }
        handlers.onText(words[index]);
        index += 1;
      }, intervalMs);
    },
    sendAudio() {},
    async close() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}
