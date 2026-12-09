// Home with real data: what needs doing, then what changed. Each role sees only what it may read.
import { useCallback } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { Badge, Button, ErrorState, LoadingState, Panel } from '../ui';
import type { Page } from '../sample';
import { auditLog, errorSummary, listReports, readSettings } from './api';
import { attention, type Item } from './attention';
import { useServer } from './useServer';

const badge = { bad: ['bad', 'Act now'], warn: ['warn', 'To do'], info: ['ivory', 'In effect'] } as const;

export function LiveHomePage({ canReports, canControls, canAudit, go }: { canReports: boolean; canControls: boolean; canAudit: boolean; go: (p: Page) => void }) {
  const load = useCallback(async () => {
    const [settings, reports, errors, log] = await Promise.all([
      readSettings(),
      canReports ? listReports() : null,
      canReports ? errorSummary() : null,
      canAudit ? auditLog() : null,
    ]);
    return { settings, reports, errors, log, items: attention({ reports, errors, settings, now: Date.now() }) };
  }, [canReports, canAudit]);
  const { data, error, reload } = useServer(load);

  if (error) return <ErrorState title={`We couldn’t load Home. ${error}`} onRetry={reload} />;
  if (!data) return <LoadingState label="Checking what needs you…" />;
  const may: Record<Item['page'], boolean> = { Support: canReports, Controls: canControls };
  return <>
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <h2 className="font-display text-sm font-bold">Needs your attention</h2>
        <Button variant="quiet" onClick={reload}><RefreshCw size={13} />Refresh</Button>
      </div>
      {data.items.length === 0
        ? <div className="p-8 text-center"><CheckCircle2 size={26} className="mx-auto text-leaf" /><p className="mt-3 text-sm font-semibold">All clear</p><p className="mt-1 text-xs text-muted">{canReports ? 'No open reports, recent crashes or paused features.' : 'No paused features, banner or required update.'}</p></div>
        : <ul className="divide-y divide-line">{data.items.map((i) => <li key={i.key} className="flex flex-wrap items-center gap-3 p-4">
          <Badge tone={badge[i.tone][0]}>{badge[i.tone][1]}</Badge>
          <div className="min-w-0 flex-1 basis-60"><div className="break-words text-xs font-semibold">{i.title}</div><div className="mt-1 break-words text-[11px] text-muted">{i.detail}</div></div>
          {may[i.page] && <Button onClick={() => go(i.page)}>Open {i.page}<ArrowRight size={13} /></Button>}
        </li>)}</ul>}
    </Panel>
    {data.log && data.log.length > 0 && <Panel className="mt-4 overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line p-4"><h2 className="font-display text-sm font-bold">Recent changes</h2><Button variant="quiet" onClick={() => go('Audit log')}>All changes<ArrowRight size={13} /></Button></div>
      <ul className="divide-y divide-line">{data.log.slice(0, 5).map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 p-4"><div className="min-w-0"><div className="text-xs font-semibold">{r.action}{r.target ? ` · ${r.target}` : ''}</div><div className="mt-1 break-words text-[11px] text-muted">{r.actor}: {r.reason}</div></div><div className="text-[11px] text-muted">{new Date(r.at).toLocaleString()}</div></li>)}</ul>
    </Panel>}
  </>;
}
