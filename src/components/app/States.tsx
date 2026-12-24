'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { t } from '@/i18n';
import { api, messageOf } from '@/lib/client';

export const Loading = ({ text = t.app.loading }: { text?: string }) => <p role="status" className="wait py-16 text-xl font-650">{text}</p>;
export const Failed = ({ text, retry }: { text: string; retry?: () => void }) => <div role="alert" className="grid justify-items-start gap-5 py-10"><p className="stamp text-3xl text-rot">{t.app.failed}</p><p className="max-w-[52ch] text-lg">{text}</p>{retry && <button className="btn" onClick={retry}>{t.app.retry}</button>}</div>;

/** Закрытый раздел: пример задания и дорога в Pro вместо пустой страницы. */
export function Locked({ title, children }: { title?: string; children?: React.ReactNode }) {
  return (
    <div className="grid gap-px lg:grid-cols-[1.4fr_1fr]">
      <div className="sheet">{children}</div>
      <aside className="flex flex-col justify-between gap-8 bg-gelb p-[clamp(1.25rem,3.2vw,2.5rem)]"><p className="disp text-5xl">{title ?? t.app.locked.title}</p><div><Link href="/pricing" className="btn btn-lg w-full">{t.app.locked.cta}</Link><p className="mt-3 font-550">{t.app.locked.price}</p></div></aside>
    </div>
  );
}

/** Хвостик урока: спрашивает подтверждение и занимает один из пяти бесплатных уроков. */
export function Unlock({ id, title, left, className = 'btn btn-gelb', label = t.app.levels.closed }: { id: string; title: string; left: number; className?: string; label?: string }) {
  const c = t.app.levels, d = useRef<HTMLDialogElement>(null), router = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  if (left <= 0) return <Link href="/pricing" className={className.replace('btn-gelb', 'btn-paper')}>{c.proOnly}</Link>;
  const yes = async () => { setBusy(true); setErr(''); try { await api(`/api/lessons/${id}/unlock`); d.current?.close(); router.push(`/lessons/${id}`, { transitionTypes: ['turn'] }); router.refresh(); } catch (e) { setErr(messageOf(e)); setBusy(false); } };
  return (
    <>
      <button className={className} onClick={() => d.current?.showModal()}>{label}</button>
      <dialog ref={d} className="sheet" onClick={(e) => { if (e.target === e.currentTarget) d.current?.close(); }}>
        <h2 className="h2">{c.confirmTitle}</h2><p className="mt-3 text-xl font-650" lang="de">{title}</p><p className="mt-4 text-lg">{c.confirm(left - 1)}</p>
        {err && <p role="alert" className="mt-4 font-650 text-rot">{err}</p>}
        <div className="mt-7 flex flex-wrap gap-3"><button className="btn" disabled={busy} onClick={yes}>{c.yes}</button><button className="btn btn-paper" onClick={() => d.current?.close()}>{c.no}</button></div>
      </dialog>
    </>
  );
}
