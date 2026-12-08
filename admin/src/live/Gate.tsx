// Sign-in for staff: email and password, then a code from an authenticator app. What this screen shows is
// only a convenience; the database refuses everything until both have been checked.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import App from '../App';
import { Button, ErrorState, LoadingState, Panel } from '../ui';
import { supabase, whoAmI, type Me } from './api';

type Step =
  | { at: 'loading' } | { at: 'signedOut' } | { at: 'notStaff' } | { at: 'failed' }
  | { at: 'enrol'; factorId?: string; qr?: string; secret?: string }
  | { at: 'verify'; factorId: string }
  | { at: 'ready'; me: Me };

const field = 'mt-1.5 min-h-10 w-full rounded-lg border border-line bg-[#101010] px-3 text-sm text-ivory';

function Frame({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) {
  return <main className="grid min-h-screen place-items-center bg-ink p-4 text-ivory"><Panel className="w-full max-w-sm p-6">
    <div className="font-display text-[22px] font-extrabold tracking-[-.06em]">tomo<span className="text-coral">.</span></div>
    <div className="text-[11px] tracking-[.14em] text-muted">COMMAND CENTRE</div>
    <h1 className="mt-6 font-display text-lg font-bold">{title}</h1>
    <p className="mt-1 text-xs leading-5 text-muted">{detail}</p>
    {children}
  </Panel></main>;
}

export function Gate() {
  const auth = supabase!.auth;
  const [step, setStep] = useState<Step>({ at: 'loading' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const evaluate = useCallback(async () => {
    try {
      const { data: { session } } = await auth.getSession();
      if (!session) return setStep({ at: 'signedOut' });
      const me = await whoAmI();
      if (!me) return setStep({ at: 'notStaff' });
      const level = await auth.mfa.getAuthenticatorAssuranceLevel();
      if (level.error) throw level.error;
      if (level.data.currentLevel === 'aal2') return setStep({ at: 'ready', me: await whoAmI() ?? me });
      const factors = await auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const factor = factors.data.totp[0]; // verified factors only
      setStep(factor ? { at: 'verify', factorId: factor.id } : { at: 'enrol' });
    } catch (e) {
      console.error(e);
      setStep({ at: 'failed' });
    }
  }, [auth]);

  useEffect(() => {
    void evaluate();
    const { data } = auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') setStep({ at: 'signedOut' }); });
    return () => data.subscription.unsubscribe();
  }, [auth, evaluate]);

  async function run(task: () => Promise<string | void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      setError((await task()) || '');
    } catch (e) {
      console.error(e);
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const signOut = () => { setPassword(''); setCode(''); setError(''); void auth.signOut(); };

  const signIn = (e: FormEvent) => { e.preventDefault(); void run(async () => {
    const { error: failed } = await auth.signInWithPassword({ email: email.trim(), password });
    if (failed) return 'That email and password didn’t work.';
    setPassword('');
    await evaluate();
  }); };

  const startEnrol = () => void run(async () => {
    // An unfinished earlier attempt would block a new one.
    const factors = await auth.mfa.listFactors();
    for (const f of factors.data?.all ?? []) if (f.status !== 'verified') await auth.mfa.unenroll({ factorId: f.id });
    const { data, error: failed } = await auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Command Centre' });
    if (failed) return failed.message;
    setStep({ at: 'enrol', factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  });

  const verify = (factorId: string) => (e: FormEvent) => { e.preventDefault(); void run(async () => {
    const { error: failed } = await auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    setCode('');
    if (failed) return 'That code didn’t work. Wait for the next one and try again.';
    await evaluate();
  }); };

  const problem = error && <p role="alert" className="mt-3 text-xs text-coral">{error}</p>;
  const codeForm = (factorId: string) => <form onSubmit={verify(factorId)} className="mt-4">
    <label className="block text-xs">6-digit code<input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={field} /></label>
    {problem}
    <button type="submit" disabled={busy || code.length !== 6} className="mt-4 min-h-10 w-full rounded-lg bg-ivory text-xs font-semibold text-ink disabled:opacity-45">Verify</button>
  </form>;
  const out = <Button variant="quiet" className="mt-3 w-full" onClick={signOut}>Sign out</Button>;

  switch (step.at) {
    case 'ready': return <App live={{ ...step.me, signOut }} />;
    case 'loading': return <main className="mx-auto max-w-sm bg-ink p-4 pt-24 text-ivory"><LoadingState label="Checking your sign-in…" /></main>;
    case 'failed': return <main className="mx-auto max-w-md p-4 pt-24 text-ivory"><ErrorState title="We couldn’t check your sign-in" onRetry={() => { setStep({ at: 'loading' }); void evaluate(); }} />{out}</main>;
    case 'notStaff': return <Frame title="No access" detail="This account isn’t on the Command Centre team. Ask the owner to add it.">{out}</Frame>;
    case 'verify': return <Frame title="Enter your code" detail="Open your authenticator app and enter the code for Tomo.">{codeForm(step.factorId)}{out}</Frame>;
    case 'enrol': return <Frame title="Add a second step" detail="Staff sign-in needs an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password and similar).">
      {step.factorId ? <>
        <img src={step.qr} alt="QR code to scan with your authenticator app" className="mx-auto mt-4 h-44 w-44 rounded-lg bg-white p-2" />
        <p className="mt-3 break-all text-center text-[11px] text-muted">Can’t scan? Enter this key: <span className="font-mono text-ivory">{step.secret}</span></p>
        {codeForm(step.factorId)}
      </> : <>{problem}<Button variant="primary" className="mt-4 w-full" disabled={busy} onClick={startEnrol}>Set up authenticator</Button></>}
      {out}
    </Frame>;
    default: return <Frame title="Staff sign-in" detail="Use your Tomo account.">
      <form onSubmit={signIn} className="mt-4 space-y-3">
        <label className="block text-xs">Email<input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
        <label className="block text-xs">Password<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></label>
        {problem}
        <button type="submit" disabled={busy} className="min-h-10 w-full rounded-lg bg-ivory text-xs font-semibold text-ink disabled:opacity-45">Sign in</button>
      </form>
    </Frame>;
  }
}
