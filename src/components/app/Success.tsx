'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { t } from '@/i18n';
import { api, messageOf } from '@/lib/client';
import { FitLines } from '../FitLines';

const c = t.app.billing;
/** Адресу страницы не верим: Pro подтверждает только сервер. */
export function Success({ pro }: { pro: boolean }) {
  const r = useRouter(), [state, setState] = useState<'wait' | 'ok' | 'slow'>(pro ? 'ok' : 'wait'), [err, setErr] = useState('');
  const check = useCallback(async () => (await api<{ plan: string }>('/api/me/entitlements', { method: 'GET' })).plan === 'pro', []);
  useEffect(() => {
    if (state !== 'wait') return; let live = true; const began = Date.now();
    void (async () => { while (live && Date.now() - began < 30_000) { try { if (await check()) { if (live) { setState('ok'); r.refresh(); } return; } } catch { /* пробуем дальше */ } await new Promise((x) => setTimeout(x, 2000)); } if (live) setState('slow'); })();
    return () => { live = false; };
  }, [state, check, r]);
  if (state === 'ok') return <section className="paste bg-gelb px-6 py-12 sm:px-12"><FitLines text={c.ok.join(' ')} max={9} cap={24} /><p className="mt-8 text-xl font-600">{c.okText}</p><Link href="/dashboard" className="btn btn-lg mt-8" transitionTypes={['turn']}>{c.go}</Link></section>;
  return <section className="sheet"><h1 className={`h1 ${state === 'wait' ? 'wait' : ''}`}>{state === 'wait' ? c.wait : c.slow}</h1><p className="mt-5 max-w-[52ch] text-xl">{state === 'wait' ? c.waitText : c.slowText}</p>{state === 'slow' && <div className="mt-7 flex flex-wrap gap-3"><button className="btn" onClick={async () => { setErr(''); try { const x = await api<{ plan: string }>('/api/billing/sync'); if (x.plan === 'pro') { setState('ok'); r.refresh(); } else setErr(c.slow); } catch (e) { setErr(messageOf(e)); } }}>{c.check}</button><Link href="/pricing" className="btn btn-paper">{c.again}</Link></div>}{err && <p role="alert" className="mt-4 font-650 text-rot">{err}</p>}</section>;
}
