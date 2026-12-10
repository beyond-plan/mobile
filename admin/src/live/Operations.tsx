// Support and Controls with real data.
import { useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorState, LoadingState, Panel, cx, type AskRisk } from '../ui';
import { errorSummary, listReports, readSettings, reporterEmail, setReportStatus, updateSettings, type Report, type Settings } from './api';
import { useSave, useServer } from './useServer';

const when = (iso: string) => new Date(iso).toLocaleString();
const field = 'min-h-9 rounded-md border border-line bg-[#111] px-2 text-xs text-ivory';
const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="mb-3 rounded-lg border border-[#70443d] bg-[#2b1e1b] p-3 text-xs">{text}</p> : null);

const loadSupport = async () => {
  const [reports, errors] = await Promise.all([listReports(), errorSummary()]);
  return { reports, errors };
};

/** Reports that arrived with the same error sit together, so one fix is looked at once. */
function groupByError(reports: Report[]) {
  const groups = new Map<string, Report[]>();
  for (const r of reports) {
    const key = r.last_error ?? r.id;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.values()];
}

export function LiveSupportPage({ canReply, canReveal, askRisk, toast }: { canReply: boolean; canReveal: boolean; askRisk: AskRisk; toast: (s: string) => void }) {
  const { data, error, reload } = useServer(loadSupport);
  const { save, busy, problem } = useSave(toast, reload);
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  function reply(r: Report) {
    askRisk({
      title: 'Show their email to reply?', description: 'The address is shown here so you can write to them. This is recorded.', action: 'Show email', affected: `1 person (${r.masked_email})`,
      onConfirm: ({ reason }) => void save(async () => { const email = await reporterEmail(r.id, reason); setRevealed((x) => ({ ...x, [r.id]: email })); }, 'Email shown.'),
    });
  }

  if (error) return <ErrorState title={`We couldn’t load support. ${error}`} onRetry={reload} />;
  if (!data) return <LoadingState label="Loading reports…" />;
  const shown = data.reports.filter((r) => r.status === filter);
  return <>
    <Problem text={problem} />
    <div className="mb-3 flex items-center gap-2">
      {(['open', 'resolved'] as const).map((f) => <Button key={f} variant={filter === f ? 'primary' : 'secondary'} onClick={() => setFilter(f)}>{f === 'open' ? 'Open' : 'Resolved'} ({data.reports.filter((r) => r.status === f).length})</Button>)}
      <Button variant="quiet" className="ml-auto" onClick={reload}><RefreshCw size={13} />Refresh</Button>
    </div>
    {shown.length === 0 ? <EmptyState title={filter === 'open' ? 'No open reports' : 'Nothing resolved yet'} detail="Messages sent from Help > Report a problem appear here." /> :
      <div className="space-y-3">{groupByError(shown).map((group) => <Panel key={group[0].id} className="overflow-hidden">
        {group.length > 1 && <div className="border-b border-line bg-[#1d1a17] px-4 py-2 text-[11px] font-semibold">{group.length} reports with the same error: {group[0].last_error}</div>}
        <ul className="divide-y divide-line">{group.map((r) => <li key={r.id} className="p-4">
          <p className="whitespace-pre-wrap break-words text-sm">{r.message}</p>
          <p className="mt-2 text-[11px] text-muted">{[when(r.created_at), r.app_version && `v${r.app_version}`, r.platform, r.screen, r.last_error].filter(Boolean).join(' · ')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted">{revealed[r.id] ?? r.masked_email}</span>
            {revealed[r.id] ? <a className="text-[11px] font-semibold underline" href={`mailto:${revealed[r.id]}?subject=${encodeURIComponent('Your Tomo report')}`}>Write email</a>
              : canReveal && <Button onClick={() => reply(r)} disabled={busy}>Reply</Button>}
            {canReply && <Button className="ml-auto" disabled={busy} onClick={() => void save(() => setReportStatus(r.id, r.status === 'open' ? 'resolved' : 'open'), r.status === 'open' ? 'Marked resolved.' : 'Reopened.')}>{r.status === 'open' ? 'Mark resolved' : 'Reopen'}</Button>}
          </div>
        </li>)}</ul>
      </Panel>)}</div>}
    <Panel className="mt-4 overflow-hidden">
      <div className="border-b border-line p-4"><h2 className="font-display text-sm font-bold">App errors, last 14 days</h2><p className="mt-1 text-[11px] text-muted">From signed-in people. Codes and screen names only. Native crashes are in Play Console.</p></div>
      {data.errors.length === 0 ? <p className="p-4 text-xs text-muted">No errors recorded.</p> :
        <ul className="divide-y divide-line">{data.errors.map((e) => <li key={`${e.kind}|${e.name}|${e.code}|${e.screen}`} className="flex flex-wrap items-start gap-3 p-4">
          <Badge tone={e.kind === 'crash' ? 'bad' : 'warn'}>{e.kind === 'crash' ? 'Crash' : 'Request'}</Badge>
          <div className="min-w-0 flex-1 basis-48"><div className="text-xs font-semibold">{[e.name, e.code].filter(Boolean).join(' · ')}</div><div className="mt-1 break-words text-[11px] text-muted">{[e.screen, e.detail].filter(Boolean).join(' · ')}</div></div>
          <div className="text-right text-[11px] text-muted"><div className="font-semibold text-ivory">{e.people} {e.people === 1 ? 'person' : 'people'} · {e.occurrences}×</div><div>{e.versions ? `v${e.versions} · ` : ''}{when(e.last_seen)}</div></div>
        </li>)}</ul>}
    </Panel>
  </>;
}

const SWITCHES = [
  { key: 'invites_enabled', name: 'Invites', off: 'Nobody can create an invite link or join with one.' },
  { key: 'uploads_enabled', name: 'Document uploads', off: 'No new documents. Existing files still open.' },
  { key: 'polls_enabled', name: 'Polls', off: 'No new polls. People can still vote.' },
  { key: 'visa_hints_enabled', name: 'Visa and passport hints', off: 'No entry hints are shown. The official links still are.' },
] as const;

export function LiveControlsPage({ askRisk, toast }: { askRisk: AskRisk; toast: (s: string) => void }) {
  const { data, error, reload } = useServer(readSettings);
  const { save, busy, problem } = useSave(toast, reload);
  const [banner, setBanner] = useState('');
  const [ends, setEnds] = useState('');
  const [version, setVersion] = useState('');

  const change = (changes: Partial<Settings>, request: Omit<Parameters<AskRisk>[0], 'onConfirm'>, done: string) =>
    askRisk({ ...request, onConfirm: ({ reason }) => void save(() => updateSettings(changes, reason), done) });

  function publish(e: FormEvent) {
    e.preventDefault();
    change({ banner_message: banner.trim(), banner_ends_at: ends ? new Date(ends).toISOString() : null },
      { title: 'Show this banner?', description: banner.trim(), action: 'Publish', affected: 'Everyone using Tomo' }, 'Banner published.');
  }
  function requireVersion(e: FormEvent) {
    e.preventDefault();
    change({ min_version: version.trim() },
      { title: `Require version ${version.trim()}?`, description: 'Every older installed app is blocked until it is updated. Only choose a version people can already download.', action: 'Require update', affected: `Everyone below ${version.trim()}`, kind: 'danger' }, 'Minimum version set.');
  }

  if (error) return <ErrorState title={`We couldn’t load the settings. ${error}`} onRetry={reload} />;
  if (!data) return <LoadingState label="Loading the settings…" />;
  return <>
    <Problem text={problem} />
    <p className="mb-3 text-[11px] text-muted">Installed apps pick up a change the next time they are opened or brought back. Pauses are also enforced by the database.</p>
    <Panel className="overflow-hidden"><ul className="divide-y divide-line">{SWITCHES.map((s) => {
      const on = data[s.key];
      return <li key={s.key} className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 basis-48"><div className="text-xs font-semibold">{s.name}</div><div className="mt-1 text-[11px] text-muted">When paused: {s.off}</div></div>
        <Badge tone={on ? 'good' : 'bad'}>{on ? 'On' : 'Paused'}</Badge>
        <Button disabled={busy} variant={on ? 'danger' : 'primary'} onClick={() => change({ [s.key]: !on },
          { title: `${on ? 'Pause' : 'Resume'} ${s.name.toLowerCase()}?`, description: on ? s.off : 'Works again for everyone.', action: on ? 'Pause' : 'Resume', affected: 'Everyone using Tomo', kind: on ? 'danger' : 'normal' }, on ? `${s.name} paused.` : `${s.name} resumed.`)}>{on ? 'Pause' : 'Resume'}</Button>
      </li>;
    })}</ul></Panel>

    <Panel className="mt-4 p-4">
      <h2 className="font-display text-sm font-bold">Banner</h2>
      <p className="mt-1 text-[11px] text-muted">{data.banner_message ? `Now showing: “${data.banner_message}”${data.banner_ends_at ? ` until ${when(data.banner_ends_at)}` : ''}` : 'No banner.'}</p>
      <form onSubmit={publish} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-[11px] text-muted">Message (up to 160 characters)<input required maxLength={160} value={banner} onChange={(e) => setBanner(e.target.value)} className={field} /></label>
        <label className="flex flex-col gap-1 text-[11px] text-muted">Stop showing (optional)<input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} className={field} /></label>
        <button type="submit" disabled={busy || !banner.trim()} className="min-h-9 rounded-lg bg-ivory px-3 text-xs font-semibold text-ink disabled:opacity-45">Publish</button>
        {data.banner_message && <Button disabled={busy} onClick={() => change({ banner_message: null, banner_ends_at: null }, { title: 'Remove the banner?', description: data.banner_message!, action: 'Remove', affected: 'Everyone using Tomo' }, 'Banner removed.')}>Remove</Button>}
      </form>
    </Panel>

    <Panel className={cx('mt-4 p-4', !!data.min_version && 'border-[#735d32]')}>
      <h2 className="font-display text-sm font-bold">Minimum app version</h2>
      <p className="mt-1 text-[11px] text-muted">{data.min_version ? `Apps older than ${data.min_version} are asked to update. The emergency card stays available.` : 'No update is required.'}</p>
      <form onSubmit={requireVersion} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[11px] text-muted">Version, like 1.2.0<input required pattern="\d+\.\d+\.\d+" value={version} onChange={(e) => setVersion(e.target.value)} className={field} /></label>
        <button type="submit" disabled={busy} className="min-h-9 rounded-lg border border-line bg-[#202020] px-3 text-xs font-semibold disabled:opacity-45">Require update</button>
        {data.min_version && <Button disabled={busy} onClick={() => change({ min_version: null }, { title: 'Stop requiring an update?', description: 'Older apps work again.', action: 'Stop requiring', affected: 'Everyone using Tomo' }, 'No update is required now.')}>Clear</Button>}
      </form>
    </Panel>
  </>;
}
