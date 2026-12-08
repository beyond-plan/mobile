/**
 * Notes what went wrong so we can fix it: a name, a code, the screen and the app version. Never request or
 * response contents. Messages from crashes are scrubbed of anything that could identify someone.
 * This module knows nothing about Supabase; AppServices gives it somewhere to send.
 */
export type ErrorRecord = { kind: 'crash' | 'request'; name: string; code: string | null; detail: string | null; screen: string | null };

const PER_SESSION = 20;

let sink: ((record: ErrorRecord) => Promise<unknown>) | null = null;
let screen: string | null = null;
let lastError: string | null = null;
const sent = new Set<string>();

export function setErrorSink(next: typeof sink): void {
  sink = next;
}
/** The route's pattern, e.g. "trips/[tripId]/budget": never the actual ids. */
export function setCurrentScreen(next: string): void {
  screen = next;
}
/** Attached to a problem report. */
export const getLastError = () => lastError;

export function resetErrorLog(): void {
  sent.clear();
  lastError = null;
  screen = null;
  sink = null;
}

export function scrub(message: string): string {
  return message
    .replace(/\b\w+:\/\/\S+/g, '[link]')
    .replace(/[^\s"'()<>]+@[^\s"'()<>]+/g, '[email]')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/(["'`])(?:(?!\1)[^\n])*\1/g, '[text]')
    .replace(/\d{4,}/g, '[number]')
    .slice(0, 200);
}

function note(record: ErrorRecord): void {
  lastError = [record.name, record.code, record.screen].filter(Boolean).join(' · ').slice(0, 300);
  const key = `${record.kind}|${record.name}|${record.code}|${record.screen}`;
  if (!sink || sent.has(key) || sent.size >= PER_SESSION) return;
  sent.add(key);
  // Logging must never cause an error of its own.
  void sink(record).catch(() => {});
}

export function noteCrash(error: unknown): void {
  const e = error instanceof Error ? error : null;
  note({ kind: 'crash', name: (e?.name || 'Error').slice(0, 80), code: null, detail: e ? scrub(e.message) : null, screen });
}

/**
 * A request the server refused. `path` is the address without its query, e.g. "/rest/v1/expenses".
 * Sign-in requests are ignored (a wrong password is not a fault), as is the error log itself.
 */
export function noteRequestFailure(method: string, path: string, status: number, code: string | null): void {
  const match = /\/(rest\/v1\/rpc|rest\/v1|storage\/v1\/object)\/([^/?]+)/.exec(path);
  if (!match || match[2] === 'app_errors') return;
  const target = match[1] === 'storage/v1/object' ? 'file' : match[2];
  note({ kind: 'request', name: `${method} ${target}`.slice(0, 80), code: `${status}${code ? ` ${code}` : ''}`.slice(0, 40), detail: null, screen });
}

/** A fetch that notes refused requests. No connection is not an error worth recording. */
export function loggingFetch(base: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await base(input, init);
    if (response.status >= 400) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const path = url.split('?')[0];
      let code: string | null = null;
      try {
        const body = (await response.clone().json()) as { code?: unknown };
        if (typeof body.code === 'string') code = body.code;
      } catch {
        // No readable body; the status is enough.
      }
      noteRequestFailure(init?.method ?? 'GET', path, response.status, code);
    }
    return response;
  };
}
