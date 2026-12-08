import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, LayoutDashboard, Search, ShieldAlert, X, Zap } from 'lucide-react';

export function cx(...s: (string | false | undefined | null)[]) { return s.filter(Boolean).join(' '); }

export const sampleBadge = <span className="rounded-md border border-[#454039] bg-[#24221f] px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[.1em] text-[#c9bbae]">Sample</span>;

export function Button({ children, onClick, variant = 'secondary', className = '', disabled = false, title, expanded }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; className?: string; disabled?: boolean; title?: string; expanded?: boolean }) {
  const base = 'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45';
  const variants = { primary: 'bg-ivory text-ink hover:bg-white', secondary: 'border border-line bg-[#202020] text-ivory hover:border-[#6b6259] hover:bg-[#282624]', quiet: 'text-muted hover:bg-[#252525] hover:text-ivory', danger: 'border border-[#70443d] bg-[#291b19] text-[#f4a497] hover:bg-[#3a2421]' };
  return <button type="button" title={title} aria-label={title} aria-expanded={expanded} disabled={disabled} onClick={onClick} className={cx(base, variants[variant], className)}>{children}</button>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={cx('rounded-xl border border-line bg-[#151515]', className)}>{children}</section>;
}

export function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="font-display text-[18px] font-bold tracking-[-.03em] text-ivory">{title}</h2>{detail && <p className="mt-1 text-xs text-muted">{detail}</p>}</div>{action}</div>;
}

export type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'ivory';
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  const t = { neutral: 'border-line bg-[#202020] text-[#b8b8b8]', good: 'border-[#45654e] bg-[#1c2a20] text-leaf', warn: 'border-[#735d32] bg-[#2b2518] text-[#e6c27d]', bad: 'border-[#70443d] bg-[#2b1e1b] text-[#eca092]', ivory: 'border-[#6d6258] bg-[#332c26] text-ivory' };
  return <span className={cx('inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-1 text-[11px] font-semibold leading-none', t[tone])}>{children}</span>;
}

export function MiniStat({ label, value, change, icon: Icon, tone = 'neutral' }: { label: string; value: string; change: string; icon: any; tone?: 'neutral' | 'good' | 'warn' | 'bad' }) {
  const cls = tone === 'good' ? 'text-leaf' : tone === 'warn' ? 'text-[#e6c27d]' : tone === 'bad' ? 'text-coral' : 'text-ivory';
  return <div className="min-w-0 border-line sm:border-l sm:pl-4 sm:first:border-0 sm:first:pl-0"><div className="flex items-center gap-2 text-[11px] text-muted"><Icon size={14} aria-hidden="true" /><span>{label}</span></div><div className="mt-2 flex flex-wrap items-baseline gap-x-2"><span className={cx('font-display text-[24px] font-bold tracking-[-.04em]', cls)}>{value}</span><span className="text-[11px] text-muted">{change}</span></div></div>;
}

export function Progress({ value, tone = 'green', label }: { value: number; tone?: 'green' | 'coral' | 'ivory'; label: string }) {
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-[#2b2b2b]"><div className={cx('h-full rounded-full', tone === 'green' ? 'bg-leaf' : tone === 'coral' ? 'bg-coral' : 'bg-ivory')} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export type ViewState = 'Ready' | 'Loading' | 'Empty' | 'Error';

export function LoadingState({ label }: { label: string }) {
  return <Panel className="mb-5 p-5"><div role="status" className="animate-pulse"><div className="h-5 w-40 rounded bg-[#2a2a2a]" /><div className="mt-4 h-16 rounded bg-[#202020]" /><div className="mt-3 h-16 rounded bg-[#202020]" /><p className="mt-3 text-xs text-muted">{label}</p></div></Panel>;
}

export function ErrorState({ title, onRetry }: { title: string; onRetry: () => void }) {
  return <Panel className="mb-5 border-[#70443d] p-5"><div role="alert" className="flex items-start gap-3"><AlertTriangle className="shrink-0 text-coral" /><div className="flex-1"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-muted">Nothing was changed. Your last successful snapshot is from 08:30.</p><Button className="mt-3" onClick={onRetry}>Retry <ArrowRight size={13} /></Button></div></div></Panel>;
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <Panel className="grid min-h-52 place-items-center p-8 text-center"><div><CheckCircle2 size={28} className="mx-auto text-leaf" /><p className="mt-3 text-sm font-semibold">{title}</p><p className="mt-1 text-xs text-muted">{detail}</p></div></Panel>;
}

/** Keeps keyboard focus inside an open dialog, closes on Escape, and returns focus afterwards. */
function useDialog(ref: RefObject<HTMLDivElement | null>, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,select')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [ref]);
}

export type Confirmed = { reason: string; message: string; temporary: boolean };
export type RiskRequest = {
  title: string; description: string; action: string; affected: string; kind?: 'danger' | 'normal';
  /** Shows a second text box, for example the reply that will be sent. */
  message?: { label: string; initial: string };
  /** Offers to undo the change automatically after 30 minutes. */
  revertable?: boolean;
  onConfirm: (c: Confirmed) => void;
};
export type AskRisk = (request: RiskRequest) => void;

const textArea = 'mt-1.5 min-h-20 w-full rounded-lg border border-line bg-[#101010] p-3 text-xs placeholder:text-[#9a9a9a]';

export function RiskModal({ request, close }: { request: RiskRequest; close: () => void }) {
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState(request.message?.initial ?? '');
  const [temporary, setTemporary] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, close);
  const ready = reason.trim().length >= 3 && (!request.message || message.trim().length > 0);
  function confirm() {
    if (!ready) return;
    request.onConfirm({ reason: reason.trim(), message: message.trim(), temporary });
    close();
  }
  return <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/70 p-4" onClick={close}>
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="risk-title" className="w-full max-w-md rounded-xl border border-[#51463a] bg-[#171717] p-5 shadow-soft" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start gap-3"><div className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-lg', request.kind === 'danger' ? 'bg-[#2b1e1b] text-coral' : 'bg-[#292417] text-[#e6c27d]')}>{request.kind === 'danger' ? <ShieldAlert size={17} /> : <AlertTriangle size={17} />}</div><div className="flex-1"><h2 id="risk-title" className="font-display text-lg font-bold">{request.title}</h2><p className="mt-1 text-xs leading-5 text-muted">{request.description}</p></div><button type="button" onClick={close} className="text-muted hover:text-ivory" aria-label="Close"><X size={16} /></button></div>
      <div className="mt-4 rounded-lg border border-line bg-[#101010] p-3"><div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Who is affected</div><p className="mt-1 text-xs font-semibold">{request.affected}</p></div>
      {request.message && <label className="mt-4 block text-xs font-medium">{request.message.label}<textarea value={message} onChange={(e) => setMessage(e.target.value)} className={textArea} /></label>}
      <label className="mt-4 block text-xs font-medium">Reason <span className="text-coral">required</span><textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is this needed? (kept in the audit log)" className={textArea} /></label>
      {request.revertable && <label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={temporary} onChange={(e) => setTemporary(e.target.checked)} />Change it back automatically after 30 minutes</label>}
      <div className="mt-4 flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button disabled={!ready} variant={request.kind === 'danger' ? 'danger' : 'primary'} onClick={confirm}>{request.action}<ArrowRight size={13} /></Button></div>
    </div>
  </div>;
}

export type Command = { label: string; kind: 'page' | 'action'; run: () => void };

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onClose);
  const list = commands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  const pick = (c: Command) => { onClose(); c.run(); };
  return <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-3 pt-[14vh]" onClick={onClose}>
    <div ref={ref} role="dialog" aria-modal="true" aria-label="Command palette" className="w-full max-w-xl overflow-hidden rounded-xl border border-[#45403a] bg-[#151515] shadow-soft" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-3 border-b border-line px-4"><Search size={17} className="text-muted" /><input autoFocus aria-label="Search pages or actions" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) pick(list[0]); }} placeholder="Search pages or actions…" className="h-14 min-w-0 flex-1 bg-transparent text-sm placeholder:text-[#9a9a9a]" /><kbd className="rounded border border-line px-1.5 py-1 text-[11px] text-muted">ESC</kbd></div>
      <div className="max-h-[55vh] overflow-y-auto p-2">{list.length ? list.map((c) => <button type="button" key={c.label} onClick={() => pick(c)} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs hover:bg-[#252525] focus:bg-[#252525]"><span className="grid h-7 w-7 place-items-center rounded-md bg-[#222] text-muted">{c.kind === 'page' ? <LayoutDashboard size={13} /> : <Zap size={13} />}</span><span className="flex-1">{c.label}</span><ArrowRight size={12} className="text-muted" /></button>) : <div className="p-5 text-center text-xs text-muted">No matching page or action.</div>}</div>
      <div className="border-t border-line px-4 py-2 text-[11px] text-muted">Only what your role can do is listed. Changes ask for a reason.</div>
    </div>
  </div>;
}

export function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="block text-xs text-[#c5c5c5]"><span className="mb-1.5 block">{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} className="min-h-10 w-full rounded-lg border border-line bg-[#101010] px-3 text-sm text-ivory" /></label>;
}
