import { useState } from 'react';
import { ArrowRight, Check, Eye, LockKeyhole, LogOut, MoreHorizontal, Plus, Search, Send, ShieldCheck, X, Zap } from 'lucide-react';
import { CAPABILITIES, ROLES, type Account, type AuditRow, type Capability, type Cluster, type Matrix, type Member, type Role } from '../sample';
import { Badge, Button, Panel, cx, sampleBadge, type AskRisk } from '../ui';

type Record_ = (action: string, reason: string, before?: string, after?: string) => void;
type Can = (c: Capability) => boolean;

export function SupportPage({ can, clusters, setClusters, askRisk, record, toast }: { can: Can; clusters: Cluster[]; setClusters: (f: (x: Cluster[]) => Cluster[]) => void; askRisk: AskRisk; record: Record_; toast: (s: string) => void }) {
  const [filter, setFilter] = useState('Open');
  const [inspecting, setInspecting] = useState<string | null>(null);
  const shown = clusters.filter((c) => filter === 'All' || c.status === filter || (filter === 'Open' && c.status === 'Investigating'));

  function reply(c: Cluster, count: number) {
    askRisk({
      title: count === 1 ? 'Reply to one reporter' : `Reply to ${count} affected accounts`,
      description: `${c.id}: ${c.title}. Each person gets their own message and cannot see the others.`,
      action: 'Send reply', affected: `${count} ${count === 1 ? 'account' : 'accounts'}`,
      message: { label: 'Reply message', initial: `Thanks for reporting this. We are looking into “${c.title.toLowerCase()}” and will update you.` },
      onConfirm: ({ reason }) => {
        if (count > 1) setClusters((xs) => xs.map((x) => (x.id === c.id ? { ...x, replied: true } : x)));
        record(count === 1 ? 'Replied to one reporter' : 'Replied to affected group', reason, c.id, 'Reply sent');
        toast(`Reply queued for ${count} sample ${count === 1 ? 'account' : 'accounts'}.`);
      },
    });
  }
  function setStatus(c: Cluster, status: Cluster['status']) {
    setClusters((xs) => xs.map((x) => (x.id === c.id ? { ...x, status } : x)));
    record(status === 'Resolved' ? 'Marked fault resolved' : 'Reopened fault', `${c.id}`, c.status, status);
    toast(`${c.id} is now ${status.toLowerCase()} (sample).`);
  }

  return <>
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-display text-sm font-bold">Problem clusters</h2><p className="mt-1 text-[11px] text-muted">Similar faults grouped so one fix or reply can help everyone affected.</p></div><label className="flex items-center gap-2 text-[11px] text-muted">Show<select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-9 rounded-md border border-line bg-[#111] px-2 text-xs text-ivory"><option>Open</option><option>Investigating</option><option>Resolved</option><option>All</option></select></label></div>
      <div className="divide-y divide-line">
        {shown.length === 0 && <p className="p-8 text-center text-xs text-muted">No {filter.toLowerCase()} faults.</p>}
        {shown.map((c) => <div key={c.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2"><Badge tone={c.status === 'Resolved' ? 'good' : c.status === 'Open' ? 'bad' : 'warn'}>{c.status}</Badge><span className="text-[11px] uppercase tracking-widest text-muted">{c.category}</span>{c.replied && c.status !== 'Resolved' && <Badge tone="ivory">Reply sent</Badge>}<span className="ml-auto font-mono text-[11px] text-muted">{c.id} · {sampleBadge}</span></div>
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center"><div className="min-w-0 flex-1"><h3 className="font-display text-[15px] font-bold">{c.title}</h3><p className="mt-1 text-[11px] text-muted">{c.versions} · {c.devices} · most recent {c.age}</p><div className="mt-2 inline-flex max-w-full items-center gap-1.5 break-all rounded bg-[#202020] px-2 py-1 font-mono text-[11px] text-[#c4a99b]"><Zap size={11} className="shrink-0" />{c.error}</div></div><div className="flex items-center gap-4 lg:w-[280px]"><div className="min-w-[90px]"><div className="font-display text-xl font-bold">{c.count}</div><div className="text-[11px] text-muted">affected accounts</div></div><Button expanded={inspecting === c.id} onClick={() => setInspecting(inspecting === c.id ? null : c.id)}>{inspecting === c.id ? 'Hide details' : 'Inspect fault'}</Button></div></div>
          {inspecting === c.id && <dl className="mt-3 grid gap-2 rounded-lg border border-line bg-[#111] p-3 text-[11px] sm:grid-cols-[120px_1fr]"><dt className="text-muted">First seen</dt><dd>{c.firstSeen}</dd><dt className="text-muted">Suggested next step</dt><dd>{c.next}</dd></dl>}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
            <Button variant="primary" disabled={!can('reply')} onClick={() => reply(c, c.count)}>Reply to affected group <Send size={13} /></Button>
            <Button disabled={!can('reply')} onClick={() => reply(c, 1)}>Reply to one reporter</Button>
            {c.status === 'Resolved'
              ? <Button variant="quiet" disabled={!can('reply')} onClick={() => setStatus(c, 'Open')}>Reopen</Button>
              : <Button variant="quiet" disabled={!can('reply')} onClick={() => setStatus(c, 'Resolved')}>Mark resolved <Check size={13} /></Button>}
          </div>
        </div>)}
      </div>
    </Panel>
    <div className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-[#141414] p-3 text-[11px] text-muted"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-leaf" />Reports include app version, device class and error code. Private trip content and attachments are never shown here.</div>
  </>;
}

export function UsersPage({ can, users, revealed, reveal, act }: { can: Can; users: Account[]; revealed: string | null; reveal: (id: string) => void; act: (id: string, action: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const items = users.filter((u) => `${u.name} ${u.email} ${u.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-display text-sm font-bold">Account lookup</h2><p className="mt-1 text-[11px] text-muted">Email stays masked unless a reason is recorded.</p></div><label className="flex h-9 w-full items-center gap-2 rounded-md border border-line bg-[#101010] px-2.5 focus-within:border-ivory sm:w-auto"><Search size={13} className="text-muted" /><input value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-xs placeholder:text-[#9a9a9a] sm:w-56" placeholder="Name, masked email, ID" aria-label="Search accounts" /></label></div>
      <ul className="divide-y divide-line">
        {items.map((u) => <li key={u.id} className="p-4">
          <div className="flex flex-wrap items-center gap-3"><div className="min-w-0 flex-1 basis-56"><div className="text-xs font-semibold">{u.name}</div><div className="mt-1 break-all font-mono text-[11px] text-muted">{u.id} · {revealed === u.id ? <span className="text-ivory">{u.fullEmail}</span> : u.email}</div></div><Badge tone={u.state === 'Active' ? 'good' : u.state === 'Suspended' ? 'bad' : 'warn'}>{u.state}</Badge><span className="w-24 text-[11px] text-muted">Joined {u.joined}</span>
            <div className="flex flex-wrap gap-1"><Button disabled={!can('reveal') || revealed === u.id} onClick={() => reveal(u.id)}><Eye size={12} />Reveal email</Button><Button disabled={!can('manage')} onClick={() => act(u.id, 'Sign out everywhere')} variant="quiet"><LogOut size={12} />Sign out</Button><Button variant="quiet" expanded={open === u.id} onClick={() => setOpen(open === u.id ? null : u.id)} title={`More actions for ${u.id}`}><MoreHorizontal size={15} />More</Button></div>
          </div>
          {open === u.id && <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-line bg-[#111] p-2">
            {u.state !== 'Active' && <Button disabled={!can('manage')} onClick={() => act(u.id, 'Restore access')}>Restore access</Button>}
            <Button disabled={!can('manage')} onClick={() => act(u.id, 'Pause uploads')}>Pause uploads</Button>
            <Button disabled={!can('manage')} onClick={() => act(u.id, 'Pause invites')}>Pause invites</Button>
            <Button disabled={!can('manage')} onClick={() => act(u.id, 'Suspend account')}>Suspend account</Button>
            <Button disabled={!can('export')} onClick={() => act(u.id, 'Export data')}>Export data</Button>
            <Button disabled={!can('manage')} variant="danger" onClick={() => act(u.id, 'Delete account')}>Delete account</Button>
          </div>}
        </li>)}
      </ul>
      {items.length === 0 && <div className="p-8 text-center text-xs text-muted">No accounts match “{query}”. Clear the search to see all sample accounts.</div>}
    </Panel>
    <p className="mt-3 flex items-start gap-2 text-[11px] text-muted"><LockKeyhole size={12} className="mt-0.5 shrink-0" />Account actions are limited by role. Admins cannot access trips, expenses, documents, photos or medical details.</p>
  </>;
}

export function TeamPage({ members, setMembers, matrix, setMatrix, askRisk, record, toast }: { members: Member[]; setMembers: (f: (x: Member[]) => Member[]) => void; matrix: Matrix; setMatrix: (f: (m: Matrix) => Matrix) => void; askRisk: AskRisk; record: Record_; toast: (s: string) => void }) {
  function changeRole(member: Member, next: Role) {
    askRisk({
      title: `Make ${member.name} ${next}?`, description: 'This changes what this teammate can view and do.', action: 'Update role', affected: '1 staff account',
      onConfirm: ({ reason }) => { setMembers((xs) => xs.map((x) => (x.name === member.name ? { ...x, role: next } : x))); record('Changed team role', reason, member.role, next); toast(`${member.name} is now ${next} (sample).`); },
    });
  }
  function toggle(role: Role, cap: Capability) {
    const allowed = matrix[role].includes(cap);
    askRisk({
      title: `${allowed ? 'Remove from' : 'Give to'} ${role}?`, description: CAPABILITIES[cap], action: 'Save permission', affected: `${role} role · all current and future members`,
      onConfirm: ({ reason }) => { setMatrix((m) => ({ ...m, [role]: allowed ? m[role].filter((c) => c !== cap) : [...m[role], cap] })); record(`Updated ${role} permission: ${CAPABILITIES[cap]}`, reason, allowed ? 'Allowed' : 'Not allowed', allowed ? 'Not allowed' : 'Allowed'); toast('Permission updated (sample).'); },
    });
  }
  return <>
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-display text-sm font-bold">Team access</h2><p className="mt-1 text-[11px] text-muted">Every staff account needs a second sign-in factor.</p></div><Button variant="primary" onClick={() => askRisk({ title: 'Invite a Viewer', description: 'Two-factor authentication is required at first sign-in.', action: 'Send invite', affected: '1 person · role: Viewer', message: { label: 'Their email', initial: '' }, onConfirm: ({ reason }) => { record('Invited a team member', reason, 'None', 'Pending invite · Viewer'); toast('Invite recorded (sample). No email is sent.'); } })}><Plus size={13} />Invite teammate</Button></div>
      <ul className="divide-y divide-line">{members.map((m) => <li key={m.name} className="flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1 basis-48"><div className="text-xs font-semibold">{m.name}</div><div className="mt-1 text-[11px] text-muted">{m.email}</div></div>{m.role === 'Owner' ? <Badge tone="ivory">Owner · fixed</Badge> : <select aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => changeRole(m, e.target.value as Role)} className="h-9 rounded-md border border-line bg-[#111] px-2 text-xs">{ROLES.filter((r) => r !== 'Owner').map((r) => <option key={r}>{r}</option>)}</select>}<Badge tone={m.twofa ? 'good' : 'warn'}>{m.twofa ? '2FA on' : '2FA needs setup'}</Badge></li>)}</ul>
    </Panel>
    <Panel className="mt-4 overflow-hidden">
      <div className="border-b border-line p-4"><h2 className="font-display text-sm font-bold">Permission matrix</h2><p className="mt-1 text-[11px] text-muted">Changes apply to the “Preview as” view at once. The Owner column is fixed so nobody can be locked out.</p></div>
      <div className="overflow-x-auto p-4"><table className="w-full min-w-[620px] text-left text-[11px]"><thead><tr className="text-muted"><th className="py-2 font-medium">Capability</th>{ROLES.map((r) => <th key={r} className="px-2 py-2 font-medium">{r}</th>)}</tr></thead><tbody className="divide-y divide-line">{(Object.keys(CAPABILITIES) as Capability[]).map((cap) => <tr key={cap}><td className="py-2">{CAPABILITIES[cap]}</td>{ROLES.map((r) => { const allowed = matrix[r].includes(cap); return <td key={r} className="px-2 py-2"><button type="button" disabled={r === 'Owner'} aria-pressed={allowed} aria-label={`${r}: ${CAPABILITIES[cap]}`} onClick={() => toggle(r, cap)} className={cx('grid h-7 w-9 place-items-center rounded border disabled:cursor-not-allowed disabled:opacity-60', allowed ? 'border-[#45654e] bg-[#1c2a20] text-leaf' : 'border-line bg-[#151515] text-[#9a9a9a]')}>{allowed ? <Check size={13} /> : <X size={12} />}</button></td>; })}</tr>)}</tbody></table><p className="mt-3 text-[11px] text-muted">No capability grants trip, expense, document, photo or medical content. Real enforcement must come from database policies and server checks.</p></div>
    </Panel>
  </>;
}

export function AuditPage({ rows }: { rows: AuditRow[] }) {
  const [search, setSearch] = useState('');
  const shown = rows.filter((r) => `${r.actor} ${r.action} ${r.reason}`.toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-display text-sm font-bold">Audit history</h2><p className="mt-1 text-[11px] text-muted">Actor, time, reason and before/after are kept together.</p></div><label className="flex h-9 items-center gap-2 rounded-md border border-line bg-[#101010] px-2.5 focus-within:border-ivory"><Search size={13} className="text-muted" /><input value={search} onChange={(e) => setSearch(e.target.value)} className="w-40 bg-transparent text-xs placeholder:text-[#9a9a9a]" placeholder="Filter actions" aria-label="Filter audit events" /></label></div>
      <div className="divide-y divide-line">{shown.map((r, i) => <div key={`${r.time}-${r.action}-${i}`} className="grid gap-3 p-4 sm:grid-cols-[100px_150px_minmax(0,1fr)]"><div className="text-[11px] text-muted">{r.time}</div><div className="text-xs font-semibold">{r.actor}</div><div><div className="text-xs font-semibold">{r.action}</div><div className="mt-1 text-[11px] text-muted">Reason: {r.reason}</div><div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]"><span className="text-muted">Before</span><Badge>{r.before}</Badge><ArrowRight size={11} className="text-muted" /><span className="text-muted">After</span><Badge tone="ivory">{r.after}</Badge></div></div></div>)}</div>
      {shown.length === 0 && <div className="p-8 text-center text-xs text-muted">No matching actions. Try clearing the filter.</div>}
    </Panel>
    <p className="mt-3 flex items-center gap-2 text-[11px] text-muted"><LockKeyhole size={12} />This preview keeps sample events in memory only; they reset on reload.</p>
  </>;
}
