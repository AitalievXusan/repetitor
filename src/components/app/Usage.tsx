'use client';
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { plural, t } from '@/i18n';
import { raw } from '@/lib/client';
import { FitLines } from '../FitLines';

type U = { used: number; limit: number | null; over: boolean; attach: () => () => void; touch: () => void };
const Ctx = createContext<U | null>(null);
export const useUsage = () => { const c = useContext(Ctx); if (!c) throw new Error('UsageProvider'); return c; };

/** Каждые 15 секунд отмечает занятие, если вкладка видна и за последнюю минуту было действие. */
export function UsageProvider({ initial, children }: { initial: { used: number; limit: number | null }; children: React.ReactNode }) {
  const [s, set] = useState(initial), [over, setOver] = useState(false), [n, setN] = useState(0), last = useRef(0);
  const touch = useCallback(() => { last.current = Date.now(); }, []);
  const attach = useCallback(() => { setN((x) => x + 1); return () => setN((x) => x - 1); }, []);
  const beat = useCallback(async () => {
    try { const r = (await (await raw('/api/learning/heartbeat')).json()) as { used: number; limit: number | null }; set(r); setOver(r.limit !== null && r.used >= r.limit); } catch { /* следующий сигнал через 15 секунд */ }
  }, []);
  useEffect(() => { set(initial); if (initial.limit === null) setOver(false); }, [initial.used, initial.limit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setOver(true); window.addEventListener('daily-limit', f); return () => window.removeEventListener('daily-limit', f); }, []);
  const on = n > 0 && !over;
  useEffect(() => {
    if (!on) return;
    touch(); void beat();
    const ev = ['pointerdown', 'keydown', 'scroll', 'pointermove'] as const;
    ev.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const id = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - last.current < 60_000) void beat(); }, 15_000);
    return () => { clearInterval(id); ev.forEach((e) => window.removeEventListener(e, touch)); };
  }, [on, beat, touch]);
  const value = useMemo(() => ({ ...s, used: over && s.limit !== null ? s.limit : s.used, over, attach, touch }), [s, over, attach, touch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Полоска объявления с десятью хвостиками: минута прошла, хвостик оторван. */
export function MinuteTabs() {
  const { used, limit } = useUsage();
  if (limit === null) return <span className="disp -mt-0.5 flex h-10 items-center bg-gelb px-3 text-lg leading-none">{t.app.minutes.pro}</span>;
  const left = Math.max(0, Math.ceil((limit - used) / 60));
  return (
    <div className="flex items-start gap-2.5" role="img" aria-label={t.app.minutes.aria(left)}>
      <span className="num hidden pt-1 text-sm font-650 sm:block">{left ? t.app.minutes.left(`${left} ${plural(left, t.common.minuteForms)}`) : t.app.minutes.over}</span>
      <span className="num pt-1 text-sm font-700 sm:hidden">{left}</span>
      <span className="flex border-t-4 border-black" style={{ perspective: '200px' }}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={`mtab ${i >= left ? 'is-torn' : ''} ${left <= 2 ? 'bg-orange' : 'bg-gelb'}`} />)}</span>
    </div>
  );
}

/** Ставится на экраны, где время считается. Когда минуты вышли, вместо занятия показывает лист «Feierabend». */
export function Learning({ children }: { children: React.ReactNode }) {
  const { attach, over, used, limit } = useUsage();
  useEffect(() => attach(), [attach]);
  if (over) return <LimitSheet />;
  const left = limit === null ? null : limit - used;
  return <>{left !== null && left <= 120 && left > 0 && <p role="status" className="paste mb-6 bg-orange px-5 py-3 font-700">{t.app.minutes.warn}</p>}{children}</>;
}
export function LimitSheet() {
  const c = t.app.limit;
  return (
    <section className="paste relative overflow-hidden bg-gelb px-6 py-12 sm:px-12 sm:py-16">
      <div className="sun !top-[72%]" aria-hidden="true" />
      <div className="relative">
        <FitLines text={c.lines[0]} cap={18} as="h1" />
        <p className="mt-8 max-w-[46ch] text-xl font-550">{c.text}</p>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/pricing" className="btn btn-lg">{c.pro}</Link><Link href="/dashboard" className="btn btn-paper btn-lg">{c.tomorrow}</Link></div>
      </div>
    </section>
  );
}
