'use client';
import { useEffect, useState } from 'react';
import { t } from '@/i18n';
import { api, messageOf } from '@/lib/client';
import type { PublicExercise } from '@/lib/content-types';
import { LEVEL_PAPER, LEVELS, type Level } from '@/lib/levels';
import { Exercise } from './exercise/Exercise';
import { FitLines } from './FitLines';

const c = t.auth.onboarding;
type Step = { done: true; level: Level } | { done: false; level: Level; step: number; steps: number; run: { id: string; questions: PublicExercise[] } };

function Placement({ onLevel }: { onLevel: (l: Level) => void }) {
  const [s, setS] = useState<Step | null>(null), [i, setI] = useState(0), [err, setErr] = useState('');
  const next = async (runId?: string) => { setErr(''); try { const r = await api<Step>('/api/placement', { body: { runId } }); setI(0); setS(r); if (r.done) onLevel(r.level); } catch (e) { setErr(messageOf(e)); } };
  useEffect(() => { void next(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <div className="grid justify-items-start gap-4"><p role="alert" className="max-w-[52ch] text-lg font-650">{err}</p><button className="btn" onClick={() => void next(s && !s.done ? s.run.id : undefined)}>{t.common.retry}</button></div>;
  if (!s || s.done) return <p className="wait text-xl font-650">{t.app.loading}</p>;
  const p = LEVEL_PAPER[s.level];
  return (
    <div>
      <div className="mb-8 flex items-center gap-4"><span className="disp px-3 py-1.5 text-2xl leading-none" style={{ background: p.bg, color: p.fg }}>{s.level}</span><span className="font-650">{c.block(s.step, s.steps)}</span><span className="num ml-auto">{t.app.ex.of(i + 1, s.run.questions.length)}</span></div>
      <Exercise key={s.run.questions[i].id} ex={s.run.questions[i]} silent answerUrl="/api/placement/answer" runId={s.run.id} onNext={() => { if (i + 1 < s.run.questions.length) setI(i + 1); else void next(s.run.id); }} />
    </div>
  );
}
export function Onboarding({ needAdult, level: preset, test }: { needAdult: boolean; level?: Level; test: boolean }) {
  const [goal, setGoal] = useState(''), [mode, setMode] = useState<'zero' | 'test' | 'know'>(preset ? 'know' : test ? 'test' : 'zero'), [level, setLevel] = useState<Level>(preset ?? 'A1'), [adult, setAdult] = useState(!needAdult), [phase, setPhase] = useState<'ask' | 'test' | 'result'>('ask'), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const save = async (l: Level | undefined, onboarded: boolean) => api('/api/me', { method: 'PATCH', body: { level: l, goal: goal || undefined, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined, adult: adult || undefined, ...(onboarded && { onboarded: true }) } });
  const go = async () => { setBusy(true); setErr(''); try { if (mode === 'test') { await save(undefined, false); setPhase('test'); } else { await save(mode === 'zero' ? 'A0' : level, true); window.location.href = '/dashboard'; return; } } catch (e) { setErr(messageOf(e)); } setBusy(false); };
  if (phase === 'test') return <><h1 className="h1 mb-9">{c.testTitle}</h1><Placement onLevel={async (l) => { setLevel(l); setPhase('result'); await save(undefined, true).catch(() => {}); }} /></>;
  if (phase === 'result') { const p = LEVEL_PAPER[level]; return <div className="paste p-8 sm:p-14" style={{ background: p.bg, color: p.fg }}><p className="text-xl font-700">{c.result}</p><div className="max-w-md"><FitLines text={level} cap={62} /></div><p className="mt-6 max-w-[40ch] text-xl font-600">{t.landing.levels[level].title}</p><p className="mt-3 max-w-[44ch] text-lg">{c.resultText}</p><a href="/dashboard" className="btn btn-paper btn-lg mt-8">{c.go}</a></div>; }
  return (
    <div className="grid gap-12">
      <div className="max-w-3xl"><FitLines text={c.title.join(' ')} max={10} cap={19} /></div>
      <fieldset><legend className="mb-4 text-2xl font-800">{c.goalQ}</legend><div className="flex flex-wrap gap-2">{c.goals.map((g) => <button key={g} type="button" aria-pressed={goal === g} onClick={() => setGoal(goal === g ? '' : g)} className="choice !w-auto">{g}</button>)}</div></fieldset>
      <fieldset><legend className="mb-4 text-2xl font-800">{c.levelQ}</legend>
        <div className="grid max-w-2xl gap-2">
          <button type="button" aria-pressed={mode === 'zero'} onClick={() => setMode('zero')} className="choice">{c.zero}<span className="block text-base font-500">{c.zeroText}</span></button>
          <button type="button" aria-pressed={mode === 'test'} onClick={() => setMode('test')} className="choice">{c.test}<span className="block text-base font-500">{c.testText}</span></button>
          <button type="button" aria-pressed={mode === 'know'} onClick={() => setMode('know')} className="choice">{c.know}</button>
          {mode === 'know' && <div className="flex flex-wrap gap-1.5 pt-1">{LEVELS.map((l) => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className="disp px-4 py-3 text-xl outline-offset-2 aria-pressed:outline-4 aria-pressed:outline-black aria-pressed:outline" style={{ background: LEVEL_PAPER[l].bg, color: LEVEL_PAPER[l].fg, border: '2px solid #000' }}>{l}</button>)}</div>}
        </div></fieldset>
      {needAdult && <label className="flex items-center gap-3 text-lg"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="size-5 accent-black" />{c.adult}</label>}
      {err && <p role="alert" className="font-650 text-rot">{err}</p>}
      <button className={`btn btn-lg justify-self-start ${busy ? 'wait' : ''}`} disabled={busy || !adult} onClick={go}>{mode === 'test' ? c.begin : c.start}</button>
    </div>
  );
}
