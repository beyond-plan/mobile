export type AuthCallbackResult = { kind: 'code'; code: string } | { kind: 'error'; message: string } | { kind: 'none' };

type ExchangeClient = {
  auth: { exchangeCodeForSession(code: string): Promise<{ error: { message: string } | null }> };
};

/**
 * Parses hostname/path/query from a URL the same way expo-linking's own parse() does (confirmed
 * against its source), but via the plain URL global directly rather than expo-linking itself: that
 * module's parse() also calls into Expo's manifest (getHostUri(), for stripping Expo Go's tunnel
 * path prefix) which isn't relevant to this app's custom scheme or its production web origin, and
 * isn't available outside a running Expo app (e.g. in Jest). Returns null for an unparseable URL.
 */
function parseIncomingUrl(url: string): { hostname: string | null; path: string | null; queryParams: Record<string, string> } | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const queryParams: Record<string, string> = {};
  parsed.searchParams.forEach((value, key) => {
    queryParams[key] = value;
  });
  return {
    hostname: parsed.hostname || null,
    path: parsed.pathname.replace(/^\/+/, '') || null,
    queryParams,
  };
}

/**
 * Matches both URL shapes this app's auth/callback redirect can take: on web the custom path lands
 * entirely in `path` (e.g. http://host/auth/callback), but a bare custom-scheme URL
 * (jenny://auth/callback) has no host-with-slashes, so the URL parser reads "auth" as the hostname
 * and "callback" as the path.
 */
function isAuthCallbackPath(parsed: { hostname: string | null; path: string | null }): boolean {
  const path = parsed.path?.replace(/\/+$/, '') ?? '';
  if (path === 'auth/callback') return true;
  return parsed.hostname === 'auth' && path === 'callback';
}

/** Parses an incoming URL for this app's PKCE auth code or error, ignoring URLs that aren't our auth/callback redirect. */
export function parseAuthCallbackUrl(url: string): AuthCallbackResult {
  const parsed = parseIncomingUrl(url);
  if (!parsed || !isAuthCallbackPath(parsed)) return { kind: 'none' };

  const errorMessage = parsed.queryParams.error_description || parsed.queryParams.error;
  if (errorMessage) return { kind: 'error', message: errorMessage };

  const code = parsed.queryParams.code;
  if (code) return { kind: 'code', code };

  return { kind: 'none' };
}

/**
 * Exchanges a PKCE auth code for a session at most once per code, no matter how many times
 * handleUrl/exchangeCode is called with it — needed because a single redirect can reach the app
 * through more than one path (e.g. both Linking.getInitialURL() and a "url" event firing for the
 * same cold-launch link, or expo-web-browser's own result alongside a system-level deep link).
 */
export function createAuthCallbackHandler(getClient: () => ExchangeClient) {
  const processedCodes = new Set<string>();

  async function exchangeCode(code: string): Promise<void> {
    if (processedCodes.has(code)) return;
    processedCodes.add(code);
    const { error } = await getClient().auth.exchangeCodeForSession(code);
    if (error) throw new Error(error.message);
  }

  async function handleUrl(url: string): Promise<void> {
    const result = parseAuthCallbackUrl(url);
    if (result.kind === 'code') {
      await exchangeCode(result.code);
    } else if (result.kind === 'error') {
      throw new Error(result.message);
    }
  }

  return { handleUrl, exchangeCode };
}
