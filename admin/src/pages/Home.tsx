import { Activity, AlertTriangle, Archive, ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, Clock3, Database, FileCheck2, FileClock, Gauge, Headphones, LockKeyhole, Pause, Shield, Users, Wallet } from 'lucide-react';
import { PRODUCT, STORAGE, type AuditRow, type Capability, type Cluster, type Guidance, type Page } from '../sample';
import { Badge, Button, MiniStat, Panel, SectionTitle, cx, sampleBadge, ErrorState, LoadingState, type ViewState } from '../ui';

type Props = {
  view: ViewState; retry: () => void; can: (c: Capability) => boolean; go: (p: Page) => void;
  clusters: Cluster[]; content: Guidance[]; audit: AuditRow[]; invitesPaused: boolean; resumeInvites: () => void;
};

export function HomePage({ view, retry, can, go, clusters, content, audit, invitesPaused, resumeInvites }: Props) {
  const open = clusters.filter((c) => c.status !== 'Resolved');
  const openReports = open.reduce((n, c) => n + c.count, 0);
  const awaiting = open.filter((c) => !c.replied).reduce((n, c) => n + c.count, 0);
  const biggest = [...open].sort((a, b) => b.count - a.count)[0];
  const due = content.filter((c) => c.state !== 'Current').length;
  const pages = (n: number) => `${n} guidance ${n === 1 ? 'page' : 'pages'}`;

  const alerts = [
    biggest && biggest.count >= 5 && { need: 'reports' as const, icon: Headphones, title: 'Support reports are clustering', detail: `${biggest.count} similar reports · ${biggest.title.toLowerCase()}${biggest.replied ? ' · reply sent' : ''}`, impact: 'Could block group formation', action: 'Review cluster', to: 'Support' as Page, tone: 'coral' },
    STORAGE.pct >= 70 && { need: 'costs' as const, icon: Database, title: `File storage at ${STORAGE.pct}% of free allowance`, detail: `${STORAGE.used} of ${STORAGE.limit} used · projected limit in ${STORAGE.eta}`, impact: 'Uploads may pause at limit', action: 'Review usage', to: 'Finance' as Page, tone: 'amber' },
    due > 0 && { need: 'controls' as const, icon: FileClock, title: 'Travel guidance needs review', detail: `${pages(due)} passed the review date`, impact: 'Information may be out of date', action: 'Review content', to: 'Controls' as Page, tone: 'amber' },
  ].filter((a): a is Exclude<typeof a, false | undefined | 0> => !!a && can(a.need));
  const shown = view === 'Empty' ? [] : alerts;

  const shortcuts = [
    { need: 'reports' as const, label: 'Triage reports', detail: `${openReports} open · ${awaiting} awaiting reply`, icon: Headphones, to: 'Support' as Page },
    { need: 'costs' as const, label: 'Review free-plan usage', detail: 'Storage is nearest the limit', icon: Wallet, to: 'Finance' as Page },
    { need: 'controls' as const, label: 'Check content dates', detail: due ? `${pages(due)} due` : 'All pages current', icon: FileCheck2, to: 'Controls' as Page },
  ].filter((s) => can(s.need));

  return <>
    {invitesPaused && <div role="status" className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#725c32] bg-[#211e17] px-3 py-2 text-[11px] text-[#e6c27d]"><Pause size={13} />New invites are paused. They resume automatically after 30 minutes.{can('controls') && <Button variant="quiet" className="ml-auto" onClick={resumeInvites}>Resume now</Button>}</div>}

    {(can('health') || can('reports') || can('costs')) && <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl border border-line bg-[#141414] p-4 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] sm:p-5">
      {can('health') && <MiniStat label="Weekly active shared trips" value={String(PRODUCT.weeklySharedTrips)} change={PRODUCT.weeklyChange} icon={Users} tone="good" />}
      {can('reports') && <MiniStat label="Open problem reports" value={String(openReports)} change={`${awaiting} need a reply`} icon={Headphones} tone={openReports ? 'warn' : 'good'} />}
      {can('health') && <MiniStat label="Invite → joined" value={`${PRODUCT.inviteJoined}%`} change="7-day cohort" icon={ArrowUpRight} tone="good" />}
      {can('costs') && <MiniStat label="Free-plan runway" value="6 wk" change="Storage is closest" icon={Gauge} tone="warn" />}
    </div>}

    {view === 'Loading' ? <LoadingState label="Loading operational signals…" />
      : view === 'Error' ? <ErrorState title="We couldn’t load the latest operations" onRetry={retry} />
      : <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,.8fr)]">
        <Panel className="overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5"><div><div className="flex items-center gap-2"><AlertTriangle size={16} className="text-coral" /><h2 className="font-display text-[16px] font-bold">Needs your attention</h2></div><p className="mt-1 text-xs text-muted">{shown.length ? 'Act now to prevent user friction or service interruption.' : 'Items appear here when they cross an action threshold.'}</p></div><Badge tone={shown.length ? 'bad' : 'good'}>{shown.length ? `${shown.length} ${shown.length === 1 ? 'ACTION' : 'ACTIONS'}` : 'CLEAR'}</Badge></div>
          {shown.length === 0
            ? <div className="grid min-h-[220px] place-items-center p-6 text-center"><div><CheckCircle2 size={28} className="mx-auto text-leaf" /><p className="mt-3 font-semibold">You’re clear for now</p><p className="mt-1 text-xs text-muted">Nothing your role can act on is waiting.</p></div></div>
            : <div className="divide-y divide-line">{shown.map((a, i) => <div key={a.title} className="grid gap-3 px-4 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:px-5"><div className={cx('grid h-9 w-9 place-items-center rounded-lg', a.tone === 'coral' ? 'bg-[#2b1e1b] text-coral' : 'bg-[#292417] text-[#e6c27d]')}><a.icon size={17} /></div><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-[13px] font-semibold">{a.title}</h3>{sampleBadge}</div><p className="mt-1 text-[11px] text-muted">{a.detail}</p><p className="mt-1 text-[11px] text-[#d7c1a8]">Why it matters: {a.impact}</p></div><Button onClick={() => go(a.to)} variant={i === 0 ? 'primary' : 'secondary'}>{a.action}<ArrowRight size={13} /></Button></div>)}</div>}
        </Panel>

        <Panel className="p-4 sm:p-5">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Activity size={16} className="text-leaf" /><h2 className="font-display text-[16px] font-bold">Service health</h2></div><Badge tone="warn">1 TO WATCH</Badge></div>
          <p className="mt-1 text-xs text-muted">No outages. Storage is approaching its limit.</p>
          <div className="mt-4 space-y-3">{[{ name: 'Database', status: 'Normal', value: '42 ms', icon: Database }, { name: 'Authentication', status: 'Normal', value: '99.9%', icon: LockKeyhole }, { name: 'File storage', status: 'Watch', value: `${STORAGE.pct}% used`, icon: Archive }].map((s) => <div key={s.name} className="flex items-center gap-3 border-b border-line pb-3 last:border-0 last:pb-0"><span className={cx('grid h-8 w-8 place-items-center rounded-md', s.status === 'Watch' ? 'bg-[#2b2518] text-[#e6c27d]' : 'bg-[#1c2a20] text-leaf')}><s.icon size={15} /></span><div className="min-w-0 flex-1"><div className="text-xs font-medium">{s.name}</div><div className="mt-0.5 text-[11px] text-muted">{s.status} · sample</div></div><span className="text-xs font-semibold">{s.value}</span></div>)}</div>
          <div className="mt-4 rounded-lg border border-[#403a32] bg-[#1b1916] p-3"><div className="flex items-center gap-2 text-[11px] font-semibold"><Clock3 size={13} className="text-[#e6c27d]" />Next risk: file storage</div><p className="mt-1 text-[11px] text-muted">At current growth, the free allowance may fill in about 6 weeks.</p>{can('costs') && <button type="button" onClick={() => go('Finance')} className="mt-2 text-[11px] font-semibold text-ivory underline decoration-[#9a9a9a] underline-offset-4">See what drives the estimate</button>}</div>
        </Panel>
      </div>}

    <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_.7fr]">
      {shortcuts.length > 0 && <Panel className="p-4 sm:p-5"><SectionTitle title="Operator shortcuts" detail="Short paths to common, high-impact work." /><div className="grid gap-2 sm:grid-cols-3">{shortcuts.map((x) => <button type="button" key={x.label} onClick={() => go(x.to)} className="group flex items-center gap-3 rounded-lg border border-line bg-[#111] p-3 text-left hover:border-[#64594e] hover:bg-[#1b1917]"><x.icon size={16} className="text-[#c9bbae]" /><span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{x.label}</span><span className="mt-1 block text-[11px] text-muted">{x.detail}</span></span><ChevronRight size={14} className="text-muted transition group-hover:translate-x-0.5" /></button>)}</div></Panel>}
      {can('audit') && <Panel className="p-4 sm:p-5"><SectionTitle title="Recent decisions" detail="Latest operator actions · sample" action={<button type="button" onClick={() => go('Audit log')} className="text-[11px] text-muted hover:text-ivory">Audit log <ArrowRight size={11} className="inline" /></button>} /><div className="space-y-3">{audit.slice(0, 3).map((r, i) => <div key={`${r.action}-${i}`} className="flex gap-3"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-leaf" /><div className="flex-1"><p className="text-[11px]">{r.action}</p><p className="mt-1 text-[11px] text-muted">{r.time} · {r.actor}</p></div></div>)}{audit.length === 0 && <p className="text-[11px] text-muted">No actions yet.</p>}</div></Panel>}
    </div>
    <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-[#9a9a9a]"><Shield size={13} className="mt-0.5 shrink-0" />Operator tools show account state and aggregate counts only. Trip details, expenses, documents, photos and health details are never available to admin roles.</p>
  </>;
}
