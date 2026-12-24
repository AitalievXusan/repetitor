'use client';
import Link from 'next/link';
import { useState } from 'react';
import { t } from '@/i18n';

const c = t.auth;
async function call(path: string, body: object): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  try {
    const r = await fetch(`/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (r.ok) { const j = await r.json().catch(() => ({})); if (j?.url && j?.redirect) { window.location.href = j.url; } return { ok: true }; }
    const j = await r.json().catch(() => ({})); return { ok: false, status: r.status, code: j?.code ?? '', message: j?.message ?? '' };
  } catch { return { ok: false, status: 0, code: 'network', message: '' }; }
}
const Err = ({ children }: { children: string }) => (children ? <p role="alert" className="font-650 text-rot">{children}</p> : null);
function Google({ next }: { next: string }) { return <><button type="button" className="btn btn-paper w-full" onClick={() => void call('sign-in/social', { provider: 'google', callbackURL: next })}>{c.google}</button><p className="text-center text-grau-500">{c.or}</p></>; }

export function LoginForm({ google, email }: { google: boolean; email: boolean }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return (
    <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(''); const r = await call('sign-in/email', { email: String(f.get('email')).trim(), password: f.get('password') }); if (r.ok) { window.location.href = '/dashboard'; return; } setBusy(false); setErr(r.status === 401 || r.status === 400 ? c.login.wrong : r.status === 429 ? c.busy : r.status === 0 ? t.errors.network : c.failed); }}>
      {google && <Google next="/dashboard" />}
      <label className="grid gap-1.5 font-650">{c.email}<input name="email" type="email" required autoComplete="email" className="field" /></label>
      <label className="grid gap-1.5 font-650">{c.password}<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
      <Err>{err}</Err>
      <button className={`btn btn-lg ${busy ? 'wait' : ''}`} disabled={busy}>{busy ? c.wait : c.login.cta}</button>
      <p className="flex flex-wrap justify-between gap-3"><span>{c.login.noAccount} <Link href="/register" className="link font-650">{c.login.toRegister}</Link></span><Link href="/forgot" className="link">{email ? c.login.forgot : c.login.forgot}</Link></p>
    </form>
  );
}
export function RegisterForm({ google, next }: { google: boolean; next: string }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const c2 = c.register;
  return (
    <form noValidate className="grid gap-5" onSubmit={async (e) => {
      e.preventDefault(); const f = new FormData(e.currentTarget), email = String(f.get('email')).trim(), password = String(f.get('password')); setErr('');
      if (!/^\S+@\S+\.\S+$/.test(email)) return setErr(c.badEmail);
      if (password.length < 8) return setErr(c.short);
      if (!f.get('adult')) return setErr(c2.adultNeeded);
      setBusy(true);
      const r = await call('sign-up/email', { name: String(f.get('name')).trim() || email.split('@')[0], email, password, adult: true });
      if (r.ok) { window.location.href = next; return; }
      setBusy(false); setErr(/EXIST/i.test(r.code) || /exist/i.test(r.message) ? c2.exists : r.status === 429 ? c.busy : r.status === 0 ? t.errors.network : c.failed);
    }}>
      {google && <Google next={next} />}
      <label className="grid gap-1.5 font-650">{c.name}<input name="name" maxLength={60} autoComplete="given-name" className="field" /></label>
      <label className="grid gap-1.5 font-650">{c.email}<input name="email" type="email" autoComplete="email" className="field" /></label>
      <label className="grid gap-1.5 font-650">{c.password}<input name="password" type="password" autoComplete="new-password" aria-describedby="ph" className="field" /><span id="ph" className="font-500 text-grau-500">{c.passwordHint}</span></label>
      <label className="flex items-start gap-3"><input name="adult" type="checkbox" className="mt-1 size-5 shrink-0 accent-black" /><span>{c2.adult} <Link href="/terms" className="link">{c2.terms}</Link> {c2.and} <Link href="/privacy" className="link">{c2.privacy}</Link></span></label>
      <Err>{err}</Err>
      <button className={`btn btn-lg ${busy ? 'wait' : ''}`} disabled={busy}>{busy ? c.wait : c2.cta}</button>
      <p>{c2.have} <Link href="/login" className="link font-650">{c2.toLogin}</Link></p>
    </form>
  );
}
export function ForgotForm({ email }: { email: boolean }) {
  const [msg, setMsg] = useState(''), f = c.forgot;
  if (!email) return <p className="text-lg">{f.off}</p>;
  return <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); await call('request-password-reset', { email: new FormData(e.currentTarget).get('email'), redirectTo: '/reset' }); setMsg(f.sent); }}><p>{f.text}</p><label className="grid gap-1.5 font-650">{c.email}<input name="email" type="email" required autoComplete="email" className="field" /></label>{msg && <p role="status" className="font-650 text-das">{msg}</p>}<button className="btn btn-lg">{f.cta}</button></form>;
}
export function ResetForm({ token }: { token: string }) {
  const [msg, setMsg] = useState(''), [err, setErr] = useState(token ? '' : c.forgot.bad), f = c.forgot;
  if (msg) return <p role="status" className="text-lg">{msg} <Link href="/login" className="link font-650">{c.login.cta}</Link></p>;
  return <form className="grid gap-5" onSubmit={async (e) => { e.preventDefault(); const p = String(new FormData(e.currentTarget).get('password')); if (p.length < 8) return setErr(c.short); const r = await call('reset-password', { newPassword: p, token }); if (r.ok) setMsg(f.done); else setErr(f.bad); }}><label className="grid gap-1.5 font-650">{c.password}<input name="password" type="password" autoComplete="new-password" className="field" /><span className="font-500 text-grau-500">{c.passwordHint}</span></label><Err>{err}</Err><button className="btn btn-lg" disabled={!token}>{f.reset}</button></form>;
}
