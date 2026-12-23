import type { AudioCapture } from './audio';
import { ListenError, type TranslationProvider } from './provider';
import { createSegmenter } from './segmenter';

/**
 * One listening session: start, pause, resume, end. Everything lives in memory and is thrown away on end:
 * no audio file, no transcript saved, no history. The microphone is stopped on pause, end, any error and when the
 * app goes to the background, so it is never left on by accident.
 */
export type ListenStatus = 'idle' | 'connecting' | 'listening' | 'paused' | 'ended' | 'error';

export type ListenMessage = { id: number; text: string };

export type ListenSnapshot = {
  status: ListenStatus;
  messages: readonly ListenMessage[];
  /** Some text is waiting for its sentence to finish ("Translating…"); the text itself is never shown. */
  translating: boolean;
  error: ListenError | null;
};

type Deps = { audio: AudioCapture; provider: () => TranslationProvider; /** The language to translate into at the start. */ targetLanguage: string };

export class ListenSession {
  private snapshot: ListenSnapshot = { status: 'idle', messages: [], translating: false, error: null };
  private listeners = new Set<(s: ListenSnapshot) => void>();
  private provider: TranslationProvider | null = null;
  private nextId = 1;
  private targetLanguage: string;
  /** Bumped on every start, pause and end, so a slow connection that finishes after the person moved on is ignored. */
  private generation = 0;
  private readonly segmenter = createSegmenter(
    (text) => this.set({ messages: [...this.snapshot.messages, { id: this.nextId++, text }] }),
    { onPendingChange: (translating) => this.set({ translating }) },
  );

  constructor(private readonly deps: Deps) {
    this.targetLanguage = deps.targetLanguage;
  }

  /** Takes effect the next time the connection opens (start or resume). */
  setTargetLanguage(code: string) {
    this.targetLanguage = code;
  }

  getSnapshot = (): ListenSnapshot => this.snapshot;

  subscribe = (listener: (s: ListenSnapshot) => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<ListenSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const l of this.listeners) l(this.snapshot);
  }

  /** Opens the connection and the microphone. Used for the first start and for resuming. */
  private async open(): Promise<void> {
    const generation = ++this.generation;
    const provider = this.deps.provider();
    this.provider = provider;
    this.set({ status: 'connecting', error: null });
    try {
      await provider.connect(this.targetLanguage, {
        onText: (delta) => {
          if (generation === this.generation) this.segmenter.push(delta);
        },
        onError: (error) => {
          if (generation === this.generation) void this.fail(error);
        },
      });
      if (generation !== this.generation) return void (await provider.close());
      await this.deps.audio.start((chunk) => {
        if (generation === this.generation) provider.sendAudio(chunk);
      });
      if (generation !== this.generation) return void (await this.deps.audio.stop());
      this.set({ status: 'listening' });
    } catch (error) {
      if (generation === this.generation) await this.fail(error instanceof ListenError ? error : new ListenError('provider'));
    }
  }

  /** Stops the microphone and the connection, keeping the messages (pause) or not (end, error). */
  private async release(): Promise<void> {
    this.generation += 1;
    const provider = this.provider;
    this.provider = null;
    await this.deps.audio.stop().catch(() => undefined);
    await provider?.close().catch(() => undefined);
  }

  private async fail(error: ListenError): Promise<void> {
    await this.release();
    this.segmenter.flush();
    this.set({ status: 'error', error });
  }

  async start(): Promise<void> {
    if (this.snapshot.status !== 'idle' && this.snapshot.status !== 'error' && this.snapshot.status !== 'ended') return;
    this.segmenter.clear();
    this.set({ messages: [], translating: false });
    await this.open();
  }

  async pause(): Promise<void> {
    if (this.snapshot.status !== 'listening' && this.snapshot.status !== 'connecting') return;
    await this.release();
    this.segmenter.flush();
    this.set({ status: 'paused' });
  }

  async resume(): Promise<void> {
    if (this.snapshot.status !== 'paused') return;
    await this.open();
  }

  /** The app went to the background: stop listening, as the microphone must not stay on unseen. */
  async onBackground(): Promise<void> {
    await this.pause();
  }

  /** Stops everything and clears the conversation. */
  async end(): Promise<void> {
    if (this.snapshot.status === 'idle') return;
    await this.release();
    this.segmenter.clear();
    this.nextId = 1;
    this.set({ status: 'ended', messages: [], translating: false, error: null });
  }

  /** Back to the start, for another session. */
  reset(): void {
    if (this.snapshot.status === 'listening' || this.snapshot.status === 'connecting' || this.snapshot.status === 'paused') return;
    this.set({ status: 'idle', messages: [], translating: false, error: null });
  }
}
