import { CHUNK_BYTES, createOpenAiProvider, REALTIME_URL, toBase64, type SocketLike } from '../features/listen/openaiProvider';

function fakeSocket() {
  const sent: string[] = [];
  const ws: SocketLike & { receive(m: object): void } = {
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send: (d) => void sent.push(d),
    close: jest.fn(),
    receive(m) {
      ws.onmessage?.({ data: JSON.stringify(m) });
    },
  };
  let seen: { url: string; headers: Record<string, string> } | null = null;
  return { ws, sent, factory: (url: string, headers: Record<string, string>) => ((seen = { url, headers }), ws), seen: () => seen };
}

const token = async () => ({ secret: 'ek_test', safetyId: 'hash' });
const handlers = () => ({ onText: jest.fn(), onError: jest.fn() });

async function connected() {
  const f = fakeSocket();
  const provider = createOpenAiProvider({ getToken: token, socket: f.factory });
  const h = handlers();
  const p = provider.connect('es', h);
  await Promise.resolve();
  await Promise.resolve();
  f.ws.onopen?.();
  f.ws.receive({ type: 'session.created' });
  await p;
  return { f, provider, h };
}

describe('toBase64', () => {
  it('encodes every padding length', () => {
    const enc = (t: string) => toBase64(Uint8Array.from(t, (c) => c.charCodeAt(0)));
    expect([enc(''), enc('f'), enc('fo'), enc('foo'), enc('foob')]).toEqual(['', 'Zg==', 'Zm8=', 'Zm9v', 'Zm9vYg==']);
  });
});

describe('OpenAI provider', () => {
  it('connects with the short-lived secret and sets the target language, without logging anything', async () => {
    const { f } = await connected();
    expect(f.seen()).toEqual({ url: REALTIME_URL, headers: { Authorization: 'Bearer ek_test', 'OpenAI-Safety-Identifier': 'hash' } });
    expect(JSON.parse(f.sent[0])).toEqual({ type: 'session.update', session: { audio: { output: { language: 'es' } } } });
  });

  it('passes on translated text only and ignores audio, source text and unknown events', async () => {
    const { f, h } = await connected();
    f.ws.receive({ type: 'session.output_transcript.delta', delta: 'Hola ' });
    f.ws.receive({ type: 'session.output_audio.delta', delta: 'AAAA' });
    f.ws.receive({ type: 'session.input_transcript.delta', delta: 'secret source' });
    f.ws.receive({ type: 'error', error: { message: 'recoverable' } });
    expect(h.onText.mock.calls).toEqual([['Hola ']]);
    expect(h.onError).not.toHaveBeenCalled();
  });

  it('sends audio in 200 ms chunks, holding the remainder', async () => {
    const { f, provider } = await connected();
    provider.sendAudio(new ArrayBuffer(CHUNK_BYTES - 100));
    expect(f.sent).toHaveLength(1); // only the session.update
    provider.sendAudio(new ArrayBuffer(300));
    const appends = f.sent.map((s) => JSON.parse(s)).filter((m) => m.type === 'session.input_audio_buffer.append');
    expect(appends).toHaveLength(1);
    expect(atob(appends[0].audio).length).toBe(CHUNK_BYTES);
  });

  it('closes by asking the service to finish, waiting for session.closed, then dropping the socket', async () => {
    const { f, provider } = await connected();
    const done = provider.close();
    expect(JSON.parse(f.sent[f.sent.length - 1])).toEqual({ type: 'session.close' });
    f.ws.receive({ type: 'session.closed' });
    await done;
    expect(f.ws.close).toHaveBeenCalled();
    provider.sendAudio(new ArrayBuffer(CHUNK_BYTES));
    expect(f.sent.filter((s) => s.includes('append'))).toHaveLength(0);
    await provider.close(); // safe twice
  });

  it('reports an unexpected drop after connecting as offline', async () => {
    const { f, h } = await connected();
    f.ws.onclose?.();
    expect(h.onError).toHaveBeenCalledWith(expect.objectContaining({ kind: 'offline' }));
  });

  it('rejects with provider when the socket closes before the session is created (for example a refused secret)', async () => {
    const f = fakeSocket();
    const p = createOpenAiProvider({ getToken: token, socket: f.factory }).connect('es', handlers());
    await Promise.resolve();
    await Promise.resolve();
    f.ws.onclose?.();
    await expect(p).rejects.toMatchObject({ kind: 'provider' });
  });

  it('rejects with timeout when the session never starts', async () => {
    jest.useFakeTimers();
    const f = fakeSocket();
    const p = createOpenAiProvider({ getToken: token, socket: f.factory }).connect('es', handlers());
    const assertion = expect(p).rejects.toMatchObject({ kind: 'timeout' });
    await jest.advanceTimersByTimeAsync(10001);
    await assertion;
    jest.useRealTimers();
  });

  it('passes a token failure through', async () => {
    const p = createOpenAiProvider({ getToken: async () => { throw Object.assign(new Error('x'), { kind: 'offline' }); } }).connect('es', handlers());
    await expect(p).rejects.toMatchObject({ kind: 'offline' });
  });
});
