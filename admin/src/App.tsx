import { useEffect, useRef, useState } from 'react';
import { Activity, CheckCircle2, Command as CommandIcon, Eye, Headphones, History, Home, LogOut, Menu, Search, ShieldCheck, SlidersHorizontal, Users, Wallet, X, Zap } from 'lucide-react';
import { ACCOUNTS, AUDIT, CLUSTERS, CONTENT, DEFAULT_MATRIX, FLAGS, MEMBERS, PAGE_NEEDS, PRODUCT, ROLES, type Capability, type Page, type Role } from './sample';
import { Badge, CommandPalette, EmptyState, ErrorState, LoadingState, Panel, RiskModal, cx, type AskRisk, type Command, type RiskRequest, type ViewState } from './ui';
import { HomePage } from './pages/Home';
import { AuditPage, SupportPage, TeamPage, UsersPage } from './pages/Operate';
import { AnalyticsPage, ControlsPage, FinancePage } from './pages/Insights';
import type { Me } from './live/api';
import { LiveHomePage } from './live/Home';
import { LiveControlsPage, LiveSupportPage } from './live/Operations';
import { LiveAuditPage, LiveTeamPage, roleName } from './live/Pages';

const nav: { label: Page; icon: typeof Home }[] = [
  { label: 'Home', icon: Home }, { label: 'Support', icon: Headphones }, { label: 'Users', icon: Users },
  { label: 'Analytics', icon: Activity }, { label: 'Finance', icon: Wallet }, { label: 'Controls', icon: SlidersHorizontal },
  { label: 'Team & access', icon: ShieldCheck }, { label: 'Audit log', icon: History },
];

const subtitles: Record<Page, string> = {
  Home: 'Your operational brief · Tuesday, 8 December',
  Support: 'Resolve recurring faults once; keep affected people informed.',
  Users: 'Account-level support actions. Personal content is never available here.',
  Analytics: 'Product signals that answer what is working and where groups get stuck.',
  Finance: 'Understand free-plan runway before a limit interrupts the service.',
  Controls: 'Change product behavior with a clear scope, reason and expiry.',
  'Team & access': 'Give each teammate the minimum access needed.',
  'Audit log': 'Every sensitive action has a reason and a before/after record.',
};

const emptyCopy: Record<Exclude<Page, 'Home'>, [string, string]> = {
  Support: ['No problem reports', 'New reports appear here, grouped by fault.'],
  Users: ['No accounts yet', 'Accounts appear here after people sign up.'],
  Analytics: ['Not enough activity yet', 'Figures appear once groups start using shared trips.'],
  Finance: ['No usage recorded', 'Limits appear after the first day of usage.'],
  Controls: ['No controls configured', 'Switches and content appear once they are set up.'],
  'Team & access': ['It’s just you', 'Invite a teammate when you need help.'],
  'Audit log': ['No actions recorded', 'Sensitive actions will be listed here.'],
};

const HALF_HOUR = 30 * 60 * 1000;
const nextView: Record<ViewState, ViewState> = { Ready: 'Loading', Loading: 'Empty', Empty: 'Error', Error: 'Ready' };

/** `live` is a signed-in staff member; without it this is the sample-data demo. */
export default function App({ live }: { live?: Me & { signOut: () => void } }) {
  const [page, setPage] = useState<Page>('Home');
  const [previewRole, setRole] = useState<Role>('Owner');
  const role = live ? roleName(live.role) : previewRole;
  const name = live?.name ?? 'Sam Patel';
  const [matrix, setMatrix] = useState(DEFAULT_MATRIX);
  const [view, setView] = useState<ViewState>('Ready');
  const [palette, setPalette] = useState(false);
  const [request, setRequest] = useState<RiskRequest | null>(null);
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [clusters, setClusters] = useState(CLUSTERS);
  const [users, setUsers] = useState(ACCOUNTS);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [members, setMembers] = useState(MEMBERS);
  const [flags, setFlags] = useState(FLAGS);
  const [content, setContent] = useState(CONTENT);
  const [banner, setBanner] = useState('A quick reminder: check local entry guidance before departure.');
  const [minVersion, setMinVersion] = useState('2.3.0');
  const [audit, setAudit] = useState(AUDIT);
  const [invitesPaused, setInvitesPaused] = useState(false);
  const timers = useRef<Record<string, number>>({});

  // Hiding things here is only tidiness: for real data the database makes the same checks itself.
  const can = (c: Capability) => (live ? live.permissions.includes(c) : matrix[role].includes(c));
  const isReal = (p: Page) => !!live && (p === 'Home' || p === 'Support' || p === 'Controls' || p === 'Team & access' || p === 'Audit log');
  const allowed = (p: Page) => { const need = PAGE_NEEDS[p]; return need === null || can(need); };
  // A page the current role may not open is never rendered, however it was reached.
  const current: Page = allowed(page) ? page : 'Home';
  const openReports = clusters.filter((c) => c.status !== 'Resolved').reduce((n, c) => n + c.count, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
      if (e.key === 'Escape') setMobileNav(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const record = (action: string, reason: string, before = '—', after = '—') =>
    setAudit((a) => [{ time: 'Just now', actor: 'Sam Patel', action, reason, before, after }, ...a]);
  const askRisk: AskRisk = (r) => setRequest(r);
  function go(p: Page) { if (!allowed(p)) return; setPage(p); setView('Ready'); setRevealed(null); setMobileNav(false); window.scrollTo(0, 0); }
  function changeRole(r: Role) { setRole(r); setView('Ready'); setRevealed(null); }
  function later(key: string, run: () => void) { window.clearTimeout(timers.current[key]); timers.current[key] = window.setTimeout(run, HALF_HOUR); }

  function reveal(id: string) {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    askRisk({
      title: 'Reveal account email', description: 'Reveal only when needed to resolve this account issue.', action: 'Reveal email', affected: `1 account (${u.id}) · hidden again when you leave this page`,
      onConfirm: ({ reason }) => { setRevealed(id); record(`Revealed email for ${u.id}`, reason, 'Masked', 'Revealed'); },
    });
  }

  function actOnUser(id: string, action: string) {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    const detail: Record<string, [string, string]> = {
      'Sign out everywhere': ['All devices must sign in again.', u.state],
      'Pause uploads': ['They keep their trips but cannot add files.', 'Uploads paused'],
      'Pause invites': ['They cannot send new invites.', 'Invites paused'],
      'Suspend account': ['They cannot use Tomo until restored. Others on their trips are unaffected.', 'Suspended'],
      'Restore access': ['Removes the current pause or suspension.', 'Active'],
      'Export data': ['Prepares a copy of this account’s own data for the account holder. Staff cannot open it.', u.state],
      'Delete account': ['Permanent. Removes the account and its personal data.', 'Deleted'],
    };
    const [description, state] = detail[action];
    askRisk({
      title: `${action}?`, description, action, affected: `1 account (${u.id})`, kind: action === 'Delete account' || action === 'Suspend account' ? 'danger' : 'normal',
      onConfirm: ({ reason }) => {
        setUsers((xs) => (action === 'Delete account' ? xs.filter((x) => x.id !== id) : xs.map((x) => (x.id === id ? { ...x, state } : x))));
        record(`${action} · ${u.id}`, reason, u.state, state);
        setToast(`${action}: done for ${u.id} (sample).`);
      },
    });
  }

  function toggleFlag(name: string) {
    const f = flags.find((x) => x.name === name);
    if (!f) return;
    const next = !f.enabled;
    const set = (enabled: boolean, temporary: boolean) => setFlags((xs) => xs.map((x) => (x.name === name ? { ...x, enabled, temporary } : x)));
    askRisk({
      title: `${next ? 'Enable' : 'Disable'} ${f.name}?`, description: f.desc, action: next ? 'Enable' : 'Disable', affected: next ? 'All active groups will get this feature' : 'The feature becomes unavailable for all groups', revertable: true,
      onConfirm: ({ reason, temporary }) => {
        window.clearTimeout(timers.current[name]);
        set(next, temporary);
        record(`${next ? 'Enabled' : 'Disabled'} ${f.name}`, reason, f.enabled ? 'On' : 'Off', `${next ? 'On' : 'Off'}${temporary ? ' for 30 min' : ''}`);
        setToast(`${f.name} ${next ? 'enabled' : 'disabled'}${temporary ? ' for 30 minutes' : ''} (sample).`);
        if (temporary) later(name, () => { set(f.enabled, false); record(`Restored ${f.name}`, 'Temporary change expired', next ? 'On' : 'Off', f.enabled ? 'On' : 'Off'); });
      },
    });
  }

  function resumeInvites(reason = 'Resumed by operator') {
    window.clearTimeout(timers.current.invites);
    setInvitesPaused(false);
    record('Resumed new invites', reason, 'Paused', 'Enabled');
  }
  function pauseInvites() {
    askRisk({
      title: 'Pause new invites?', description: 'New group invitations are unavailable while you investigate. They resume after 30 minutes.', action: 'Pause invites', affected: `${PRODUCT.weeklySharedTrips} active shared trips`,
      onConfirm: ({ reason }) => { setInvitesPaused(true); record('Paused new invites', reason, 'Enabled', 'Paused for 30 min'); setToast('Invites paused for 30 minutes (sample).'); later('invites', () => resumeInvites('Temporary pause expired')); },
    });
  }

  const commands: Command[] = [
    ...nav.filter((n) => allowed(n.label)).map((n) => ({ label: n.label, kind: 'page' as const, run: () => go(n.label) })),
    ...(can('controls') && !live ? [invitesPaused ? { label: 'Resume new invites', kind: 'action' as const, run: () => resumeInvites() } : { label: 'Pause new invites', kind: 'action' as const, run: pauseInvites }] : []),
  ];

  function body() {
    if (live && current === 'Team & access') return <LiveTeamPage myName={live.name} askRisk={askRisk} toast={setToast} />;
    if (live && current === 'Audit log') return <LiveAuditPage />;
    if (live && current === 'Support') return <LiveSupportPage canReply={can('reply')} canReveal={can('reveal')} askRisk={askRisk} toast={setToast} />;
    if (live && current === 'Controls') return <LiveControlsPage askRisk={askRisk} toast={setToast} />;
    if (live && current === 'Home') return <LiveHomePage canReports={can('reports')} canControls={can('controls')} canAudit={can('audit')} go={go} />;
    if (current === 'Home') return <HomePage view={view} retry={() => setView('Ready')} can={can} go={go} clusters={clusters} content={content} audit={audit} invitesPaused={invitesPaused} resumeInvites={() => resumeInvites()} />;
    if (view === 'Loading') return <LoadingState label={`Loading ${current.toLowerCase()}…`} />;
    if (view === 'Error') return <ErrorState title={`We couldn’t load ${current.toLowerCase()}`} onRetry={() => setView('Ready')} />;
    if (view === 'Empty') return <EmptyState title={emptyCopy[current][0]} detail={emptyCopy[current][1]} />;
    switch (current) {
      case 'Support': return <SupportPage can={can} clusters={clusters} setClusters={setClusters} askRisk={askRisk} record={record} toast={setToast} />;
      case 'Users': return <UsersPage can={can} users={users} revealed={revealed} reveal={reveal} act={actOnUser} />;
      case 'Analytics': return <AnalyticsPage />;
      case 'Finance': return <FinancePage />;
      case 'Controls': return <ControlsPage flags={flags} toggleFlag={toggleFlag} banner={banner} setBanner={setBanner} minVersion={minVersion} setMinVersion={setMinVersion} content={content} setContent={setContent} askRisk={askRisk} record={record} setToast={setToast} />;
      case 'Team & access': return <TeamPage members={members} setMembers={setMembers} matrix={matrix} setMatrix={setMatrix} askRisk={askRisk} record={record} toast={setToast} />;
      case 'Audit log': return <AuditPage rows={audit} />;
    }
  }

  return <div className="min-h-screen bg-ink text-ivory">
    <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-md focus:bg-ivory focus:px-3 focus:py-2 focus:text-xs focus:text-ink">Skip to content</a>
    <div className="flex min-h-screen">
      <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-[232px] shrink-0 flex-col overflow-y-auto border-r border-line bg-[#101010] px-4 py-5 transition-transform lg:visible lg:sticky lg:top-0 lg:h-screen lg:translate-x-0', mobileNav ? 'visible translate-x-0' : 'invisible -translate-x-full')}>
        <div className="mb-8 flex items-center justify-between px-2"><div><div className="font-display text-[22px] font-extrabold tracking-[-.06em]">tomo<span className="text-coral">.</span></div><div className="text-[11px] tracking-[.14em] text-muted">COMMAND CENTRE</div></div><button type="button" className="text-muted lg:hidden" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={19} /></button></div>
        <div className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-[.18em] text-[#9a9a9a]">Operate</div>
        <nav className="space-y-1" aria-label="Main navigation">{nav.filter((n) => allowed(n.label)).map(({ label, icon: Icon }) => <button type="button" key={label} onClick={() => go(label)} className={cx('flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[12px] font-medium transition', current === label ? 'bg-[#26231f] text-ivory' : 'text-[#9c9c9c] hover:bg-[#1d1d1d] hover:text-ivory')} aria-current={current === label ? 'page' : undefined}><Icon size={16} strokeWidth={1.8} />{label}{!live && label === 'Support' && openReports > 0 && <span className="ml-auto rounded-full bg-[#38231f] px-2 py-0.5 text-[11px] text-coral">{openReports}</span>}</button>)}</nav>
        <div className="mt-auto space-y-3 pt-6">{!live && <Panel className="p-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-leaf" /><span className="text-[11px] font-semibold">No outages</span></div><p className="mt-1 pl-4 text-[11px] text-muted">Sample status</p></Panel>}<div className="flex items-center gap-2 rounded-lg border border-line bg-[#161616] p-2.5"><div className="grid h-8 w-8 place-items-center rounded-full bg-[#312922] font-display text-xs font-bold">{name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><div className="truncate text-[11px] font-semibold">{name}</div><div className="text-[11px] text-muted">{role}{live ? '' : ' · Demo view'}</div></div>{live && <button type="button" onClick={live.signOut} className="rounded p-1 text-muted hover:text-ivory" aria-label="Sign out"><LogOut size={14} /></button>}</div></div>
      </aside>
      {mobileNav && <button type="button" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileNav(false)} aria-label="Close menu overlay" />}
      <main className="min-w-0 flex-1" id="content">
        <header className="sticky top-0 z-20 flex h-[62px] items-center gap-3 border-b border-line bg-[#0D0D0D]/95 px-4 backdrop-blur-xl sm:px-7">
          <button type="button" onClick={() => setMobileNav(true)} className="rounded-md p-2 text-muted hover:bg-[#222] lg:hidden" aria-label="Open navigation"><Menu size={18} /></button>
          <button type="button" onClick={() => setPalette(true)} aria-label="Open command palette" className="flex h-9 min-w-0 max-w-[420px] flex-1 items-center gap-2 rounded-lg border border-line bg-[#141414] px-3 text-left text-xs text-muted hover:border-[#625b53] hover:text-ivory"><Search size={15} className="shrink-0" /><span className="truncate">Search pages and actions…</span><span className="ml-auto hidden rounded border border-line px-1.5 py-0.5 text-[11px] sm:inline-flex">Ctrl K</span></button>
          {!live && <label className="ml-auto flex items-center gap-2 text-[11px] text-muted"><span className="hidden md:inline">Preview as</span><select aria-label="Preview permissions as role" value={role} onChange={(e) => changeRole(e.target.value as Role)} className="h-9 rounded-md border border-line bg-[#151515] px-2 text-[11px] text-ivory">{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>}
        </header>
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-9">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><div className="mb-1 text-[11px] font-semibold uppercase tracking-[.19em] text-[#9a9a9a]">Tomo / {current}</div><h1 className="font-display text-[26px] font-bold tracking-[-.05em] sm:text-[30px]">{current !== 'Home' ? current : live ? `Hello, ${name}` : `Good morning, ${name.split(' ')[0]}`}</h1><p className="mt-1 text-xs text-muted">{live && current === 'Home' ? new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : subtitles[current]}</p></div>{!isReal(current) && <div className="flex items-center gap-2"><Badge tone="ivory">DEMO · SAMPLE DATA</Badge><button type="button" title="Prototype only: cycle through loading, empty and error states" onClick={() => setView(nextView[view])} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-line px-2.5 text-[11px] text-muted hover:text-ivory"><Zap size={12} />State: {view}</button></div>}</div>
          {live && !isReal(current) && <div className="mb-5 rounded-lg border border-[#514737] bg-[#211e18] px-3 py-2 text-[11px] text-[#d9c99f]">This screen is not connected yet. Its figures are made up and its buttons change nothing.</div>}
          {!live && role !== 'Owner' && <div className="mb-5 flex items-start gap-2 rounded-lg border border-[#514737] bg-[#211e18] px-3 py-2 text-[11px] text-[#d9c99f]"><Eye size={14} className="mt-0.5 shrink-0" />Role preview: {role}. This only changes what the screen shows. Real enforcement must come from database policies.</div>}
          {body()}
          <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-[#9a9a9a]"><span>{live ? 'Users, Analytics and Finance use sample data; the rest is live.' : 'Prototype uses sample data'} · No private trip content is displayed.</span><button type="button" onClick={() => setPalette(true)} className="inline-flex items-center gap-1.5 hover:text-ivory"><CommandIcon size={11} /> Command palette</button></footer>
        </div>
      </main>
    </div>
    {palette && <CommandPalette commands={commands} onClose={() => setPalette(false)} />}
    {request && <RiskModal request={request} close={() => setRequest(null)} />}
    {toast && <div role="status" className="fixed bottom-5 left-4 right-4 z-[70] flex items-start gap-2 rounded-lg border border-[#4b674f] bg-[#17231a] p-3 text-xs text-[#d9ebdc] shadow-soft sm:left-auto sm:max-w-sm"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-leaf" /><span className="flex-1">{toast}</span><button type="button" onClick={() => setToast('')} className="text-[#92aa96]" aria-label="Dismiss"><X size={14} /></button></div>}
  </div>;
}
