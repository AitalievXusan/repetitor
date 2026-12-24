'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { t } from '@/i18n';
import { learn, messageOf } from '@/lib/client';
import type { PublicExercise } from '@/lib/content-types';
import { Failed, Loading } from '../app/States';
import { Runner } from './Runner';

const c = t.app.quiz;
type Run = { id: string; score: number | null; finished: boolean; questions: PublicExercise[]; answered: { id: string; ok: boolean }[] };

export function Quiz({ kind, lessonId, back }: { kind: 'daily' | 'lesson'; lessonId?: string; back: { href: string; label: string } }) {
  const [run, setRun] = useState<Run | null>(null), [score, setScore] = useState<number | null>(null), [err, setErr] = useState('');
  const load = useCallback(async () => {
    setErr(''); setRun(null); setScore(null);
    try { const r = await learn<Run>('/api/quizzes', { body: kind === 'daily' ? { kind } : { kind, lessonId } }); setRun(r); if (r.finished) setScore(r.score); } catch (e) { setErr(messageOf(e)); }
  }, [kind, lessonId]);
  useEffect(() => { void load(); }, [load]);
  const finish = async () => { try { setScore((await learn<{ score: number }>(`/api/quizzes/${run!.id}/finish`)).score); } catch (e) { setErr(messageOf(e)); } };
  // Все вопросы отвечены, но итог не успел записаться.
  useEffect(() => { if (run && !run.finished && run.questions.length > 0 && run.answered.length === run.questions.length && score === null) void finish(); }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <Failed text={err} retry={() => (run ? void finish() : void load())} />;
  if (!run) return <Loading />;
  if (score !== null) return <Score score={score} text={kind === 'daily' ? c.doneText : undefined}>{kind === 'lesson' && <button className="btn" onClick={() => void load()}>{c.again}</button>}<Link href={back.href} className={`btn ${kind === 'lesson' ? 'btn-paper' : ''}`} transitionTypes={['turn-back']}>{back.label}</Link></Score>;
  return <Runner list={run.questions} runId={run.id} done={run.answered} onDone={() => void finish()} />;
}
export function Score({ score, text, children }: { score: number; text?: string; children: React.ReactNode }) {
  const ok = score >= 60;
  return (
    <div className="grid gap-6 py-4">
      <p className="flex flex-wrap items-center gap-x-8 gap-y-5"><span className="disp num text-[clamp(5rem,20vw,11rem)] leading-[0.8]">{score}</span><span className={`stamp text-4xl sm:text-5xl ${ok ? 'text-das' : 'text-rot'}`}>{ok ? c.resultGood : c.resultBad}</span></p>
      <p className="max-w-[48ch] text-xl">{c.text(score)} {text}</p>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}
