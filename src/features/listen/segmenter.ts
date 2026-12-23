/**
 * Turns the provider's append-only translated text into whole sentences.
 *
 * The provider sends continuous text fragments with no "sentence finished" signal, so the app decides: a sentence ends
 * at . ! ? (or the full-width 。！？) once the next character shows it was not an abbreviation or a number like "3.5",
 * or after a pause with no new text. Text that is still being built is never handed out, so unfinished words don't
 * appear as messages. Nothing here is stored: the buffer lives only as long as the session.
 */
const LATIN_END = /[.!?]+["'”’)\]]*(?=\s)/;
const CJK_END = /[。！？]+["'”’」』）]*/;

export type Segmenter = {
  /** Add the next fragment of translated text. */
  push: (delta: string) => void;
  /** Hand out whatever is left (on pause, or when the session ends). */
  flush: () => void;
  /** Throw the buffer away without handing anything out. */
  clear: () => void;
  /** True while some text is waiting for its sentence to finish. */
  hasPending: () => boolean;
};

export function createSegmenter(onSentence: (text: string) => void, options: { silenceMs?: number; onPendingChange?: (pending: boolean) => void } = {}): Segmenter {
  const silenceMs = options.silenceMs ?? 1400;
  let buffer = '';
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending = false;

  const setPending = (value: boolean) => {
    if (pending === value) return;
    pending = value;
    options.onPendingChange?.(value);
  };
  const stopTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const emit = (text: string) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean !== '') onSentence(clean);
  };
  const flush = () => {
    stopTimer();
    const rest = buffer;
    buffer = '';
    emit(rest);
    setPending(false);
  };

  /** The end of the first complete sentence in the buffer, or -1 when none is complete yet. */
  const firstEnd = (): number => {
    const latin = LATIN_END.exec(buffer);
    const cjk = CJK_END.exec(buffer);
    const latinEnd = latin ? latin.index + latin[0].length : -1;
    // A full-width terminator needs a character after it, or it could still be followed by a closing quote.
    const cjkEnd = cjk && cjk.index + cjk[0].length < buffer.length ? cjk.index + cjk[0].length : -1;
    if (latinEnd === -1) return cjkEnd;
    if (cjkEnd === -1) return latinEnd;
    return Math.min(latinEnd, cjkEnd);
  };

  return {
    push(delta) {
      if (delta === '') return;
      buffer += delta;
      for (let end = firstEnd(); end !== -1; end = firstEnd()) {
        const sentence = buffer.slice(0, end);
        buffer = buffer.slice(end);
        emit(sentence);
      }
      stopTimer();
      if (buffer.trim() === '') {
        buffer = '';
        setPending(false);
        return;
      }
      setPending(true);
      timer = setTimeout(flush, silenceMs);
    },
    flush,
    clear() {
      stopTimer();
      buffer = '';
      setPending(false);
    },
    hasPending: () => pending,
  };
}
