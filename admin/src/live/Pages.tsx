// Team & access and Audit log with real data. The other screens are still samples.
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { CAPABILITIES, ROLES, type Capability } from '../sample';
import { Badge, Button, EmptyState, ErrorState, LoadingState, Panel, cx, type AskRisk } from '../ui';
import { addStaff, auditLog, listStaff, rolePermissions, setStaff, type ServerRole } from './api';

export const roleName = (r: ServerRole) => ROLES.find((x) => x.toLowerCase() === r)!;
const ASSIGNABLE: ServerRole[] = ['admin', 'support', 'finance', 'viewer'];
const field = 'h-9 rounded-md border border-line bg-[#111] px-2 text-xs';

function useServer<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    setError('');
    load().then(setData, (e: Error) => setError(e.message));
  }, [load]);
  useEffect(reload, [reload]);
  return { data, error, reload };
}

const loadTeam = async () => {
  const [members, permissions] = await Promise.all([listStaff(), rolePermissions()]);
  return { members, permissions };
};

export function LiveTeamPage({ myName, askRisk, toast }: { myName: string; askRisk: AskRisk; toast: (s: string) => void }) {
  const { data, error, reload } = useServer(loadTeam);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ServerRole>('viewer');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(task: () => Promise<void>, done: string) {
    if (busy) return false;
    setBusy(true);
    setProblem('');
    try {
      await task();
      toast(done);
      reload();
      return true;
    } catch (e) {
      setProblem((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    if (await save(() => addStaff(email.trim(), role, reason.trim()), 'Added to the team.')) { setEmail(''); setReason(''); }
  }

  if (error) return <ErrorState title={`We couldn’t load the team. ${error}`} onRetry={reload} />;
  if (!data) return <LoadingState label="Loading the team…" />;
  return <>
    {problem && <p role="alert" className="mb-3 rounded-lg border border-[#70443d] bg-[#2b1e1b] p-3 text-xs">{problem}</p>}
    <Panel className="overflow-hidden">
      <div className="border-b border-line p-4"><h2 className="font-display text-sm font-bold">Team access</h2><p className="mt-1 text-[11px] text-muted">Every staff account needs a second sign-in factor. Owners are changed only in the database.</p></div>
      <ul className="divide-y divide-line">{data.members.map((m) => <li key={m.user_id} className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 basis-48"><div className="text-xs font-semibold">{m.name}</div><div className="mt-1 text-[11px] text-muted">{m.masked_email}</div></div>
        {m.role === 'owner' ? <Badge tone="ivory">{m.name === myName ? 'Owner · you' : 'Owner'}</Badge> : <>
          <select aria-label={`Role for ${m.name}`} value={m.role} disabled={busy} onChange={(e) => {
            const next = e.target.value as ServerRole;
            askRisk({ title: `Make ${m.name} ${roleName(next)}?`, description: 'This changes what this teammate can see and do.', action: 'Update role', affected: '1 staff account', onConfirm: ({ reason: why }) => void save(() => setStaff(m.user_id, next, m.active, why), 'Role updated.') });
          }} className={field}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}</select>
          <Button disabled={busy} variant={m.active ? 'danger' : 'secondary'} onClick={() => askRisk({ title: `${m.active ? 'Switch off' : 'Restore'} access for ${m.name}?`, description: m.active ? 'They can no longer see or do anything here. Their Tomo account is not affected.' : 'Their role applies again.', action: m.active ? 'Switch off' : 'Restore', affected: '1 staff account', kind: m.active ? 'danger' : 'normal', onConfirm: ({ reason: why }) => void save(() => setStaff(m.user_id, m.role, !m.active, why), m.active ? 'Access switched off.' : 'Access restored.') })}>{m.active ? 'Switch off' : 'Restore'}</Button>
        </>}
        {!m.active && <Badge tone="bad">Access off</Badge>}
        <Badge tone={m.second_factor ? 'good' : 'warn'}>{m.second_factor ? '2FA on' : '2FA needs setup'}</Badge>
      </li>)}</ul>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2 border-t border-line p-4">
        <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-[11px] text-muted">Their Tomo account email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={cx(field, 'text-ivory')} /></label>
        <label className="flex flex-col gap-1 text-[11px] text-muted">Role<select value={role} onChange={(e) => setRole(e.target.value as ServerRole)} className={cx(field, 'text-ivory')}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}</select></label>
        <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-[11px] text-muted">Reason<input required minLength={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className={cx(field, 'text-ivory')} /></label>
        <button type="submit" disabled={busy} className="h-9 rounded-lg bg-ivory px-3 text-xs font-semibold text-ink disabled:opacity-45">Add to team</button>
        <p className="w-full text-[11px] text-muted">They need to have signed up to Tomo already. No email is sent.</p>
      </form>
    </Panel>
    <Panel className="mt-4 overflow-hidden">
      <div className="border-b border-line p-4"><h2 className="font-display text-sm font-bold">What each role can do</h2><p className="mt-1 text-[11px] text-muted">Read from the database. Fixed for now.</p></div>
      <div className="overflow-x-auto p-4"><table className="w-full min-w-[620px] text-left text-[11px]"><thead><tr className="text-muted"><th className="py-2 font-medium">Capability</th>{ROLES.map((r) => <th key={r} className="px-2 py-2 font-medium">{r}</th>)}</tr></thead><tbody className="divide-y divide-line">{(Object.keys(CAPABILITIES) as Capability[]).map((cap) => <tr key={cap}><td className="py-2">{CAPABILITIES[cap]}</td>{ROLES.map((r) => {
        const yes = data.permissions.some((p) => p.role === r.toLowerCase() && p.permission === cap);
        return <td key={r} className="px-2 py-2">{yes ? <Check size={13} className="text-leaf" aria-label="Yes" /> : <X size={12} className="text-[#9a9a9a]" aria-label="No" />}</td>;
      })}</tr>)}</tbody></table><p className="mt-3 text-[11px] text-muted">No role gives access to anyone’s trips, expenses, documents, photos or medical details.</p></div>
    </Panel>
  </>;
}

export function LiveAuditPage() {
  const { data, error, reload } = useServer(auditLog);
  if (error) return <ErrorState title={`We couldn’t load the audit log. ${error}`} onRetry={reload} />;
  if (!data) return <LoadingState label="Loading the audit log…" />;
  if (!data.length) return <EmptyState title="No actions recorded" detail="Changes to the team will be listed here." />;
  return <Panel className="overflow-hidden">
    <div className="border-b border-line p-4"><h2 className="font-display text-sm font-bold">Audit history</h2><p className="mt-1 text-[11px] text-muted">The latest 200 changes. Entries cannot be edited or deleted from the portal.</p></div>
    <div className="divide-y divide-line">{data.map((r) => <div key={r.id} className="grid gap-3 p-4 sm:grid-cols-[130px_150px_minmax(0,1fr)]">
      <div className="text-[11px] text-muted">{new Date(r.at).toLocaleString()}</div>
      <div className="text-xs font-semibold">{r.actor}</div>
      <div><div className="text-xs font-semibold">{r.action}{r.target ? ` · ${r.target}` : ''}</div><div className="mt-1 text-[11px] text-muted">Reason: {r.reason}</div><div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]"><span className="text-muted">Before</span><Badge>{r.before_value ?? '—'}</Badge><ArrowRight size={11} className="text-muted" /><span className="text-muted">After</span><Badge tone="ivory">{r.after_value ?? '—'}</Badge></div></div>
    </div>)}</div>
  </Panel>;
}
