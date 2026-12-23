import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PHASE1_TABS } from '@/components/navigation/AppTabBar';
import { type AudioCapture } from '@/features/listen/audio';
import { LISTEN_LANGUAGES, languageByCode } from '@/features/listen/languages';
import { ListenScreen } from '@/features/listen/ListenScreen';
import { createMockProvider } from '@/features/listen/mockProvider';
import { ListenError, type ProviderHandlers, type TranslationProvider } from '@/features/listen/provider';
import { createSegmenter } from '@/features/listen/segmenter';
import { ListenSession, type ListenSnapshot } from '@/features/listen/session';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

/** Fakes that record what the session does, so the rules can be checked without a microphone or a network. */
function fakes() {
  const log: string[] = [];
  let handlers: ProviderHandlers | null = null;
  const audio: AudioCapture & { fail?: ListenError; push?: (c: ArrayBuffer) => void } = {
    async start(onChunk) {
      if (audio.fail) throw audio.fail;
      log.push('audio.start');
      audio.push = onChunk;
    },
    async stop() {
      log.push('audio.stop');
    },
  };
  const sent: ArrayBuffer[] = [];
  const makeProvider = (): TranslationProvider => ({
    async connect(language, h) {
      log.push(`connect:${language}`);
      handlers = h;
    },
    sendAudio: (chunk) => void sent.push(chunk),
    async close() {
      log.push('provider.close');
    },
  });
  return { log, audio, makeProvider, sent, text: (t: string) => handlers!.onText(t), error: (e: ListenError) => handlers!.onError(e) };
}

describe('sentence cutting', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const collect = () => {
    const out: string[] = [];
    return { out, seg: createSegmenter((t) => out.push(t), { silenceMs: 1000 }) };
  };

  it('hands out whole sentences only, as fragments arrive', () => {
    const { out, seg } = collect();
    seg.push('Where is the ');
    seg.push('station? It is ');
    expect(out).toEqual(['Where is the station?']);
    expect(seg.hasPending()).toBe(true);
    seg.push('that way. ');
    expect(out).toEqual(['Where is the station?', 'It is that way.']);
    expect(seg.hasPending()).toBe(false);
  });

  it('does not cut at numbers or abbreviations, and waits when the next character is not known yet', () => {
    const { out, seg } = collect();
    seg.push('It costs 3.5 euros and Mr.');
    expect(out).toEqual([]);
    seg.push('Lee agrees.');
    expect(out).toEqual([]); // "Mr.Lee" has no space, and "agrees." could still be followed by a quote
    jest.advanceTimersByTime(1000);
    expect(out).toEqual(['It costs 3.5 euros and Mr.Lee agrees.']);
  });

  it('finishes a sentence after a pause with no new text, and shows no half sentence before that', () => {
    const { out, seg } = collect();
    seg.push('Thank you very much');
    expect(out).toEqual([]);
    jest.advanceTimersByTime(999);
    expect(out).toEqual([]);
    jest.advanceTimersByTime(1);
    expect(out).toEqual(['Thank you very much']);
  });

  it('cuts Japanese and Chinese sentences, which have no spaces', () => {
    const { out, seg } = collect();
    seg.push('駅はどこですか？あの角です。');
    expect(out).toEqual(['駅はどこですか？']);
    jest.advanceTimersByTime(1000);
    expect(out).toEqual(['駅はどこですか？', 'あの角です。']);
  });

  it('flushes on demand, clears without handing anything out, and ignores empty fragments', () => {
    const { out, seg } = collect();
    seg.push('');
    seg.push('  ');
    expect(seg.hasPending()).toBe(false);
    seg.push('Half a thought');
    seg.flush();
    expect(out).toEqual(['Half a thought']);
    seg.push('Never shown');
    seg.clear();
    jest.advanceTimersByTime(5000);
    expect(out).toEqual(['Half a thought']);
  });
});

describe('listening session', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const make = (language = 'en') => {
    const f = fakes();
    const session = new ListenSession({ audio: f.audio, provider: f.makeProvider, targetLanguage: language });
    return { f, session };
  };

  it('starts: connects in the chosen language, then opens the microphone, and sends audio to the provider', async () => {
    const { f, session } = make('hi');
    await session.start();
    expect(f.log).toEqual(['connect:hi', 'audio.start']);
    expect(session.getSnapshot().status).toBe('listening');
    f.audio.push!(new ArrayBuffer(4));
    expect(f.sent).toHaveLength(1);
  });

  it('turns text into separate messages, never shows unfinished text, and shows a "translating" flag meanwhile', async () => {
    const { f, session } = make();
    await session.start();
    f.text('Where is the station? It is ');
    expect(session.getSnapshot().messages.map((m) => m.text)).toEqual(['Where is the station?']);
    expect(session.getSnapshot().translating).toBe(true);
    f.text('near. ');
    const messages = session.getSnapshot().messages;
    expect(messages.map((m) => m.text)).toEqual(['Where is the station?', 'It is near.']);
    expect(new Set(messages.map((m) => m.id)).size).toBe(2);
    expect(session.getSnapshot().translating).toBe(false);
  });

  it('pauses: the microphone and connection stop at once, the messages stay, and resuming opens a fresh connection', async () => {
    const { f, session } = make();
    await session.start();
    f.text('Hello there. How are you doing');
    await session.pause();
    expect(f.log.slice(-2)).toEqual(['audio.stop', 'provider.close']);
    const snap = session.getSnapshot();
    expect(snap.status).toBe('paused');
    expect(snap.messages.map((m) => m.text)).toEqual(['Hello there.', 'How are you doing']);
    await session.resume();
    expect(f.log.filter((l) => l.startsWith('connect'))).toHaveLength(2);
    expect(session.getSnapshot().status).toBe('listening');
    expect(session.getSnapshot().messages).toHaveLength(2);
  });

  it('uses the language chosen before a resume', async () => {
    const { f, session } = make('en');
    await session.start();
    await session.pause();
    session.setTargetLanguage('es');
    await session.resume();
    expect(f.log.filter((l) => l.startsWith('connect'))).toEqual(['connect:en', 'connect:es']);
  });

  it('ends: stops everything, clears the conversation, and can start again clean', async () => {
    const { f, session } = make();
    await session.start();
    f.text('Some words. And more');
    await session.end();
    expect(f.log.slice(-2)).toEqual(['audio.stop', 'provider.close']);
    expect(session.getSnapshot()).toEqual({ status: 'ended', messages: [], translating: false, error: null });
    jest.advanceTimersByTime(5000);
    expect(session.getSnapshot().messages).toEqual([]);
    session.reset();
    expect(session.getSnapshot().status).toBe('idle');
    await session.start();
    expect(session.getSnapshot().status).toBe('listening');
    expect(session.getSnapshot().messages).toEqual([]);
  });

  it('stops the microphone when the app goes to the background', async () => {
    const { f, session } = make();
    await session.start();
    await session.onBackground();
    expect(session.getSnapshot().status).toBe('paused');
    expect(f.log).toContain('audio.stop');
  });

  it('refused microphone: reports it, leaves nothing open and can try again', async () => {
    const { f, session } = make();
    f.audio.fail = new ListenError('mic-denied');
    await session.start();
    expect(session.getSnapshot().status).toBe('error');
    expect(session.getSnapshot().error?.kind).toBe('mic-denied');
    expect(f.log.slice(-2)).toEqual(['audio.stop', 'provider.close']);
    f.audio.fail = undefined;
    await session.start();
    expect(session.getSnapshot().status).toBe('listening');
    expect(session.getSnapshot().error).toBeNull();
  });

  it('provider failure while listening: stops the microphone straight away and keeps what was translated', async () => {
    const { f, session } = make();
    await session.start();
    f.text('First thing. ');
    f.error(new ListenError('offline'));
    await jest.advanceTimersByTimeAsync(0);
    const snap = session.getSnapshot();
    expect(snap.status).toBe('error');
    expect(snap.error?.kind).toBe('offline');
    expect(f.log.slice(-2)).toEqual(['audio.stop', 'provider.close']);
    expect(snap.messages.map((m) => m.text)).toEqual(['First thing.']);
  });

  it('ignores a connection that finishes after the person already ended the session', async () => {
    const log: string[] = [];
    let release!: () => void;
    const slow: TranslationProvider = {
      connect: () => new Promise<void>((r) => (release = r)),
      sendAudio: () => undefined,
      close: async () => void log.push('provider.close'),
    };
    const audio: AudioCapture = { start: async () => void log.push('audio.start'), stop: async () => void log.push('audio.stop') };
    const session = new ListenSession({ audio, provider: () => slow, targetLanguage: 'en' });
    const starting = session.start();
    await session.end();
    release();
    await starting;
    expect(log).not.toContain('audio.start');
    expect(session.getSnapshot().status).toBe('ended');
  });

  it('keeps nothing: no listeners are left behind after unsubscribing', async () => {
    const { session } = make();
    const seen: ListenSnapshot[] = [];
    const off = session.subscribe((s) => seen.push(s));
    await session.start();
    off();
    const count = seen.length;
    await session.end();
    expect(seen).toHaveLength(count);
  });
});

describe('sample provider', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('sends words on a timer until closed', async () => {
    const got: string[] = [];
    const p = createMockProvider(100);
    await p.connect('en', { onText: (t) => got.push(t), onError: jest.fn() });
    jest.advanceTimersByTime(350);
    expect(got.length).toBe(3);
    await p.close();
    jest.advanceTimersByTime(1000);
    expect(got.length).toBe(3);
  });
});

describe('languages and tab', () => {
  it('offers the 13 output languages, English first, and falls back to English for an unknown code', () => {
    expect(LISTEN_LANGUAGES).toHaveLength(13);
    expect(LISTEN_LANGUAGES[0].label).toBe('English');
    expect(new Set(LISTEN_LANGUAGES.map((l) => l.code)).size).toBe(13);
    expect(languageByCode('hi').label).toBe('Hindi');
    expect(languageByCode('xx').label).toBe('English');
  });

  it('puts Listen in the middle of the tab bar', () => {
    expect(PHASE1_TABS.map((t) => t.key)).toEqual(['index', 'trips', 'listen', 'budget', 'profile']);
    expect(PHASE1_TABS.find((t) => t.key === 'listen')?.label).toBe('Listen');
  });
});

describe('Listen screen', () => {
  const snap = (patch: Partial<ListenSnapshot> = {}): ListenSnapshot => ({ status: 'idle', messages: [], translating: false, error: null, ...patch });
  const english = LISTEN_LANGUAGES[0];
  const handlers = () => ({ onLanguageChange: jest.fn(), onStart: jest.fn(), onPause: jest.fn(), onResume: jest.fn(), onEnd: jest.fn(), onNewSession: jest.fn(), onOpenSettings: jest.fn() });

  it('start: shows the language, the privacy words and a Start button; changing the language works', async () => {
    const h = handlers();
    await renderScreen(<ListenScreen snapshot={snap()} language={english} {...h} />);
    expect(screen.getByText('Understand conversations around you.')).toBeTruthy();
    expect(screen.getByLabelText('Translate into English. Change language')).toBeTruthy();
    expect(screen.getByTestId('listen-privacy')).toHaveTextContent(/doesn’t record or save any audio or text/);
    expect(screen.getByTestId('listen-privacy')).toHaveTextContent(/may keep it briefly/);
    await fireEvent.press(screen.getByTestId('listen-language'));
    await fireEvent.press(screen.getByTestId('listen-language-hi'));
    expect(h.onLanguageChange).toHaveBeenCalledWith(expect.objectContaining({ code: 'hi' }));
    await fireEvent.press(screen.getByTestId('listen-start'));
    expect(h.onStart).toHaveBeenCalled();
  });

  it('listening: shows the microphone indicator, the direction, the sentences as bubbles and a Translating note', async () => {
    const h = handlers();
    await renderScreen(<ListenScreen snapshot={snap({ status: 'listening', messages: [{ id: 1, text: 'Where is the station?' }, { id: 2, text: 'It is near.' }], translating: true })} language={english} {...h} />);
    expect(screen.getByLabelText('Microphone is on')).toBeTruthy();
    expect(screen.getByText('Listening')).toBeTruthy();
    expect(screen.getByTestId('listen-direction')).toHaveTextContent('Any language → English');
    expect(screen.getByText('Where is the station?')).toBeTruthy();
    expect(screen.getByText('It is near.')).toBeTruthy();
    expect(screen.getByTestId('listen-translating')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('listen-pause'));
    await fireEvent.press(screen.getByTestId('listen-end'));
    expect(h.onPause).toHaveBeenCalled();
    expect(h.onEnd).toHaveBeenCalled();
  });

  it('listening with nothing yet: says what to do', async () => {
    await renderScreen(<ListenScreen snapshot={snap({ status: 'listening' })} language={english} {...handlers()} />);
    expect(screen.getByTestId('listen-empty')).toHaveTextContent(/Hold your phone toward the conversation/);
  });

  it('paused: shows Paused with no microphone indicator, keeps the messages, and offers Resume and End', async () => {
    const h = handlers();
    await renderScreen(<ListenScreen snapshot={snap({ status: 'paused', messages: [{ id: 1, text: 'Hello.' }] })} language={english} {...h} />);
    expect(screen.getByText('Paused')).toBeTruthy();
    expect(screen.queryByTestId('listen-mic-on')).toBeNull();
    expect(screen.getByText('Hello.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('listen-resume'));
    expect(h.onResume).toHaveBeenCalled();
    expect(screen.getByTestId('listen-end')).toBeTruthy();
  });

  it('ended: says nothing was saved and offers another session', async () => {
    const h = handlers();
    await renderScreen(<ListenScreen snapshot={snap({ status: 'ended' })} language={english} {...h} />);
    expect(screen.getByText('Session ended')).toBeTruthy();
    expect(screen.getByText(/Nothing was saved/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('listen-new'));
    expect(h.onNewSession).toHaveBeenCalled();
  });

  it('error: explains it in plain words, offers settings for a refused microphone, and retry', async () => {
    const h = handlers();
    await renderScreen(<ListenScreen snapshot={snap({ status: 'error', error: new ListenError('mic-denied') })} language={english} {...h} />);
    expect(screen.getByTestId('listen-error')).toHaveTextContent(/needs the microphone/);
    await fireEvent.press(screen.getByTestId('listen-settings'));
    await fireEvent.press(screen.getByTestId('listen-retry'));
    await fireEvent.press(screen.getByTestId('listen-back'));
    expect(h.onOpenSettings).toHaveBeenCalled();
    expect(h.onStart).toHaveBeenCalled();
    expect(h.onNewSession).toHaveBeenCalled();
  });

  it('error with no settings link for other problems', async () => {
    await renderScreen(<ListenScreen snapshot={snap({ status: 'error', error: new ListenError('offline') })} language={english} {...handlers()} />);
    expect(screen.getByTestId('listen-error')).toHaveTextContent(/No internet connection/);
    expect(screen.queryByTestId('listen-settings')).toBeNull();
  });
});
