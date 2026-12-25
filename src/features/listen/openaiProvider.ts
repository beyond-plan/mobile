import { getSupabaseClient } from '@/lib/supabase/client';

import { ListenError, type ProviderHandlers, type TranslationProvider } from './provider';

/**
 * Live translation through OpenAI's gpt-realtime-translate over a WebSocket (checked against the OpenAI docs
 * 2026-12-26). The app never holds the real OpenAI key: it asks our `listen-token` function for a short-lived secret.
 *
 * Nothing is stored. Translated speech the service also sends is dropped without being decoded; only the translated
 * text deltas are passed on. Source-language text is never requested.
 *
 * NOT YET CONFIRMED against the live API (the docs only show the full key on the WebSocket): that a short-lived `ek_`
 * secret is accepted in the Authorization header. If it is refused, the connection fails with a "provider" error.
 */
export const REALTIME_URL = 'wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate';
/** 200 ms of 24 kHz mono 16-bit audio, the size the service processes in. */
export const CHUNK_BYTES = 9600;
const CONNECT_TIMEOUT_MS = 10000;
const CLOSE_WAIT_MS = 2000;

export type TranslationToken = { secret: string; safetyId: string };

export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export type SocketFactory = (url: string, headers: Record<string, string>) => SocketLike;

/** React Native's WebSocket accepts request headers as a third argument; the browser type does not know it. */
const nativeSocket: SocketFactory = (url, headers) => {
  const Ctor = WebSocket as unknown as new (url: string, protocols: string[] | null, options: { headers: Record<string, string> }) => SocketLike;
  return new Ctor(url, null, { headers });
};

async function fetchToken(language: string): Promise<TranslationToken> {
  const { data, error } = await getSupabaseClient().functions.invoke('listen-token', { body: { language } });
  if (error) throw new ListenError(/fetch|network/i.test(error.message ?? '') ? 'offline' : 'provider');
  if (!data || typeof data.secret !== 'string' || typeof data.safetyId !== 'string') throw new ListenError('provider');
  return { secret: data.secret, safetyId: data.safetyId };
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += BASE64[(n >> 18) & 63] + BASE64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? BASE64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? BASE64[n & 63] : '=';
  }
  return out;
}

export function createOpenAiProvider(deps: { getToken?: (language: string) => Promise<TranslationToken>; socket?: SocketFactory } = {}): TranslationProvider {
  const getToken = deps.getToken ?? fetchToken;
  const makeSocket = deps.socket ?? nativeSocket;

  let socket: SocketLike | null = null;
  let open = false;
  let closing = false;
  let pending = new Uint8Array(0);
  let finished: (() => void) | null = null;

  const drop = () => {
    open = false;
    pending = new Uint8Array(0);
    if (socket) {
      socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
      try {
        socket.close();
      } catch {
        // already closed
      }
    }
    socket = null;
  };

  return {
    async connect(targetLanguage: string, handlers: ProviderHandlers) {
      closing = false;
      const token = await getToken(targetLanguage);
      await new Promise<void>((resolve, reject) => {
        const ws = makeSocket(REALTIME_URL, { Authorization: `Bearer ${token.secret}`, 'OpenAI-Safety-Identifier': token.safetyId });
        socket = ws;
        let settled = false;
        const fail = (kind: 'offline' | 'provider' | 'timeout') => {
          if (settled) {
            if (!closing) {
              drop();
              handlers.onError(new ListenError(kind === 'timeout' ? 'offline' : kind));
            }
            return;
          }
          settled = true;
          clearTimeout(timer);
          drop();
          reject(new ListenError(kind));
        };
        const timer = setTimeout(() => fail('timeout'), CONNECT_TIMEOUT_MS);
        ws.onopen = () => {
          ws.send(JSON.stringify({ type: 'session.update', session: { audio: { output: { language: targetLanguage } } } }));
        };
        ws.onmessage = (event) => {
          if (typeof event.data !== 'string') return;
          let message: { type?: string; delta?: unknown };
          try {
            message = JSON.parse(event.data);
          } catch {
            return;
          }
          switch (message.type) {
            case 'session.created':
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                open = true;
                resolve();
              }
              break;
            case 'session.output_transcript.delta':
              if (typeof message.delta === 'string' && message.delta) handlers.onText(message.delta);
              break;
            case 'session.closed':
              finished?.();
              break;
            default:
              // Translated speech, update acknowledgements and recoverable errors carry nothing we keep.
              break;
          }
        };
        ws.onerror = () => fail('offline');
        ws.onclose = () => fail(open ? 'offline' : 'provider');
      });
    },

    sendAudio(chunk: ArrayBuffer) {
      if (!open || !socket || closing) return;
      const incoming = new Uint8Array(chunk);
      const merged = new Uint8Array(pending.length + incoming.length);
      merged.set(pending);
      merged.set(incoming, pending.length);
      let offset = 0;
      while (merged.length - offset >= CHUNK_BYTES) {
        socket.send(JSON.stringify({ type: 'session.input_audio_buffer.append', audio: toBase64(merged.subarray(offset, offset + CHUNK_BYTES)) }));
        offset += CHUNK_BYTES;
      }
      pending = merged.slice(offset);
    },

    async close() {
      if (!socket) return;
      closing = true;
      if (open) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const waiting = new Promise<void>((resolve) => {
          finished = resolve;
          timer = setTimeout(resolve, CLOSE_WAIT_MS);
        });
        try {
          socket.send(JSON.stringify({ type: 'session.close' }));
          await waiting;
        } catch {
          // closing anyway
        }
        clearTimeout(timer);
      }
      finished = null;
      drop();
    },
  };
}
