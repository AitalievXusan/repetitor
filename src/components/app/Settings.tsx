'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { api, messageOf } from '@/lib/client';
import { LEVELS, type Level } from '@/lib/levels';

const c = t.app.settings;
export function MakeMine({ level }: { level: Level }) {
  const r = useRouter(), [busy, setBusy] = useState(false);
  return <button className="link font-650" disabled={busy} onClick={async () => { setBusy(true); try { await api('/api/me', { method: 'PATCH', body: { level } }); r.refresh(); } finally { setBusy(false); } }}>{t.app.levels.setMine}</button>;
}
export const zones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['Asia/Tashkent', 'Asia/Almaty', 'Europe/Moscow', 'Europe/Berlin']; } };
export function ProfileForm({ name, goal, level, timezone, pending }: { name: string; goal: string; level: Level; timezone: string; pending: string | null }) {
  const r = useRouter(), [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle'), [err, setErr] = useState(''), [list, setList] = useState([pending ?? timezone]);
  useEffect(() => setList([...new Set([pending ?? timezone, ...zones()])]), [pending, timezone]);
  return (
    <form className="grid max-w-xl gap-5" onChange={() => setState('idle')} onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setState('busy'); setErr(''); try { await api('/api/me', { method: 'PATCH', body: { name: String(f.get('name')).trim() || undefined, goal: String(f.get('goal')), level: f.get('level'), timezone: f.get('tz') } }); setState('ok'); r.refresh(); } catch (x) { setErr(messageOf(x)); setState('idle'); } }}>
      <label className="grid gap-1.5 font-650">{c.name}<input name="name" defaultValue={name} maxLength={60} autoComplete="given-name" className="field font-500" /></label>
      <label className="grid gap-1.5 font-650">{c.goal}<input name="goal" defaultValue={goal} maxLength={200} className="field font-500" /><span className="font-500 text-grau-500">{c.goalHint}</span></label>
      <label className="grid gap-1.5 font-650">{c.level}<select name="level" defaultValue={level} className="field font-500">{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
      <label className="grid gap-1.5 font-650">{c.tz}<select name="tz" defaultValue={pending ?? timezone} key={list.length} className="field font-500">{list.map((z) => <option key={z}>{z}</option>)}</select><span className="font-500 text-grau-500">{pending ? c.tzPending(pending) : c.tzHint}</span></label>
      {err && <p role="alert" className="font-650 text-rot">{err}</p>}
      <div className="flex items-center gap-4"><button className="btn" disabled={state === 'busy'}>{c.save}</button>{state === 'ok' && <span role="status" className="stamp text-xl text-das">{c.saved}</span>}</div>
    </form>
  );
}
/** Кнопка, которая просит сервер дать ссылку Dodo и уводит на неё. */
export function BillingButton({ action, className = 'btn', children }: { action: 'checkout' | 'portal' | 'resume'; className?: string; children: React.ReactNode }) {
  const r = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr(''); try { const x = await api<{ url?: string }>(`/api/billing/${action}`); if (x.url) { window.location.href = x.url; return; } r.refresh(); setBusy(false); } catch (e) { setErr(messageOf(e)); setBusy(false); } };
  return <div><button className={`${className} ${busy ? 'wait' : ''}`} disabled={busy} onClick={go}>{busy ? c.wait : children}</button>{err && <p role="alert" className="mt-3 max-w-[48ch] font-650">{err}</p>}</div>;
}
export function CancelPro() {
  const d = useRef<HTMLDialogElement>(null), r = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return <><button className="link font-650" onClick={() => d.current?.showModal()}>{c.cancel}</button><dialog ref={d} className="sheet"><h2 className="h2">{c.cancel}</h2><p className="mt-4 text-lg">{c.cancelText}</p>{err && <p role="alert" className="mt-3 font-650 text-rot">{err}</p>}<div className="mt-6 flex flex-wrap gap-3"><button className="btn" onClick={() => d.current?.close()}>{c.cancelNo}</button><button className="btn btn-paper" disabled={busy} onClick={async () => { setBusy(true); setErr(''); try { await api('/api/billing/cancel'); d.current?.close(); r.refresh(); } catch (e) { setErr(messageOf(e)); } finally { setBusy(false); } }}>{c.cancelYes}</button></div></dialog></>;
}
export function Exit() { return <button className="btn btn-paper" onClick={async () => { await api('/api/auth/sign-out', { body: {} }).catch(() => {}); window.location.href = '/'; }}>{c.exit}</button>; }
export function PasswordForm() {
  const [msg, setMsg] = useState(''), [err, setErr] = useState('');
  return <form className="grid max-w-xl gap-4" onSubmit={async (e) => { e.preventDefault(); const el = e.currentTarget, f = new FormData(el); setMsg(''); setErr(''); const res = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: f.get('old'), newPassword: f.get('new'), revokeOtherSessions: true }) }).catch(() => null); if (res?.ok) { setMsg(c.passwordSaved); el.reset(); } else setErr(res?.status === 400 ? t.auth.login.wrong : t.auth.failed); }}>
    <label className="grid gap-1.5 font-650">{c.oldPassword}<input type="password" name="old" required autoComplete="current-password" className="field" /></label><label className="grid gap-1.5 font-650">{c.newPassword}<input type="password" name="new" required minLength={8} autoComplete="new-password" className="field" /></label>
    {err && <p role="alert" className="font-650 text-rot">{err}</p>}{msg && <p role="status" className="font-650 text-das">{msg}</p>}<button className="btn btn-paper justify-self-start">{c.password}</button></form>;
}
export function DeleteAccount({ email }: { email: string }) {
  const d = useRef<HTMLDialogElement>(null), [v, setV] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return <><button className="link font-650 text-rot" onClick={() => d.current?.showModal()}>{c.danger}</button><dialog ref={d} className="sheet"><h2 className="h2">{c.danger}</h2><p className="mt-4 text-lg">{c.dangerText}</p><label className="mt-5 grid gap-1.5 font-650">{c.dangerHint}<input value={v} onChange={(e) => setV(e.target.value)} type="email" autoComplete="off" placeholder={email} className="field" /></label>{err && <p role="alert" className="mt-3 font-650 text-rot">{err}</p>}<div className="mt-6 flex flex-wrap gap-3"><button className="btn" disabled={busy || v.trim().toLowerCase() !== email.toLowerCase()} onClick={async () => { setBusy(true); setErr(''); try { await api('/api/me', { method: 'DELETE', body: { confirm: v } }); window.location.href = '/'; } catch (e) { setErr(messageOf(e)); setBusy(false); } }}>{c.dangerYes}</button><button className="btn btn-paper" onClick={() => d.current?.close()}>{t.common.close}</button></div></dialog></>;
}
