/**
 * An invite link opened while signed out is remembered here, so the person comes back to it after
 * signing in: (tabs)/_layout.tsx redirects while one is pending, and the invite screen clears it once
 * it's showing. Memory only: if the app is closed in between, they open the link again.
 */
let pendingToken: string | null = null;

export function rememberPendingInvite(token: string): void {
  pendingToken = token;
}

export function peekPendingInvite(): string | null {
  return pendingToken;
}

export function clearPendingInvite(): void {
  pendingToken = null;
}
