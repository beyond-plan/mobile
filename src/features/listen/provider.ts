/** What can go wrong while listening, in the words the screen needs. */
export type ListenErrorKind = 'mic-denied' | 'mic-unavailable' | 'offline' | 'provider' | 'timeout' | 'unsupported-language';

export class ListenError extends Error {
  readonly kind: ListenErrorKind;
  constructor(kind: ListenErrorKind, message = kind) {
    super(message);
    this.name = 'ListenError';
    this.kind = kind;
  }
}

export type ProviderHandlers = {
  /** The next fragment of translated text. Append-only. */
  onText: (delta: string) => void;
  /** The connection failed or dropped. The session stops the microphone. */
  onError: (error: ListenError) => void;
};

/** A live translation connection. One per listening stretch: pausing closes it, resuming opens a new one. */
export interface TranslationProvider {
  connect(targetLanguage: string, handlers: ProviderHandlers): Promise<void>;
  /** Sends a chunk of microphone audio. Ignored when not connected. */
  sendAudio(chunk: ArrayBuffer): void;
  /** Ends the connection (asking the provider to finish what it has) and drops everything held. Safe to call twice. */
  close(): Promise<void>;
}
