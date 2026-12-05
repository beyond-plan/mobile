import { createAuthCallbackHandler, parseAuthCallbackUrl } from '@/lib/supabase/authCallback';

describe('parseAuthCallbackUrl', () => {
  it('extracts the code from a web redirect', () => {
    expect(parseAuthCallbackUrl('http://localhost:8081/auth/callback?code=abc123')).toEqual({
      kind: 'code',
      code: 'abc123',
    });
  });

  it('extracts the code from a native custom-scheme redirect', () => {
    expect(parseAuthCallbackUrl('jenny://auth/callback?code=xyz789')).toEqual({
      kind: 'code',
      code: 'xyz789',
    });
  });

  it('extracts an error description over a bare error code', () => {
    expect(
      parseAuthCallbackUrl('jenny://auth/callback?error=access_denied&error_description=Link+expired'),
    ).toEqual({ kind: 'error', message: 'Link expired' });
  });

  it('falls back to the bare error code when no description is present', () => {
    expect(parseAuthCallbackUrl('jenny://auth/callback?error=access_denied')).toEqual({
      kind: 'error',
      message: 'access_denied',
    });
  });

  it('ignores URLs that are not the auth/callback redirect', () => {
    expect(parseAuthCallbackUrl('jenny://some/other/path?code=abc123')).toEqual({ kind: 'none' });
    expect(parseAuthCallbackUrl('http://localhost:8081/')).toEqual({ kind: 'none' });
  });

  it('returns none for a callback URL with neither a code nor an error', () => {
    expect(parseAuthCallbackUrl('jenny://auth/callback')).toEqual({ kind: 'none' });
  });
});

describe('createAuthCallbackHandler', () => {
  function makeClient(exchangeCodeForSession: jest.Mock) {
    return { auth: { exchangeCodeForSession } };
  }

  it('exchanges a valid code for a session', async () => {
    const exchangeCodeForSession = jest.fn().mockResolvedValue({ error: null });
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await handler.handleUrl('jenny://auth/callback?code=abc123');

    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc123');
  });

  it('throws when the exchange fails', async () => {
    const exchangeCodeForSession = jest.fn().mockResolvedValue({ error: { message: 'invalid grant' } });
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await expect(handler.handleUrl('jenny://auth/callback?code=abc123')).rejects.toThrow('invalid grant');
  });

  it('throws when the link itself carries an error', async () => {
    const exchangeCodeForSession = jest.fn();
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await expect(
      handler.handleUrl('jenny://auth/callback?error=access_denied&error_description=Link+expired'),
    ).rejects.toThrow('Link expired');
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it('exchanges the same code only once across repeated handleUrl calls (duplicate-link handling)', async () => {
    const exchangeCodeForSession = jest.fn().mockResolvedValue({ error: null });
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await handler.handleUrl('jenny://auth/callback?code=abc123');
    await handler.handleUrl('jenny://auth/callback?code=abc123');
    await handler.exchangeCode('abc123');

    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });

  it('exchanges a code only once even after a failed attempt (no retry on re-delivery)', async () => {
    const exchangeCodeForSession = jest.fn().mockResolvedValue({ error: { message: 'invalid grant' } });
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await expect(handler.handleUrl('jenny://auth/callback?code=abc123')).rejects.toThrow();
    await handler.handleUrl('jenny://auth/callback?code=abc123');

    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });

  it('still exchanges a different code after a prior one was handled', async () => {
    const exchangeCodeForSession = jest.fn().mockResolvedValue({ error: null });
    const handler = createAuthCallbackHandler(() => makeClient(exchangeCodeForSession));

    await handler.handleUrl('jenny://auth/callback?code=abc123');
    await handler.handleUrl('jenny://auth/callback?code=def456');

    expect(exchangeCodeForSession).toHaveBeenCalledTimes(2);
  });
});
