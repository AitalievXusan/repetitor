'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { t } from '@/i18n';
import { learn, messageOf } from '@/lib/client';
import type { PublicExercise, Skill, VocabItem } from '@/lib/content-types';
import { Quiz } from '../exercise/Quiz';
import { Runner } from '../exercise/Runner';
import { Markdown } from '../Markdown';
import { SkillTask } from './SkillTask';
import { Failed, Loading } from './States';

const c = t.app.lesson;
type Data = { id: string; level: string; titleDe: string; titleRu: string; goals: string[]; theoryMd: string; vocabulary: VocabItem[]; practice: PublicExercise[]; skills: { id: string; skill: Skill; title: string }[] };
type Step = keyof typeof t.app.steps;
const ART = /^(der|die|das) (.+)$/;

export function Word({ v }: { v: VocabItem }) {
  const m = ART.exec(v.de), play = () => { void new Audio(v.audio).play().catch(() => {}); };
  return (
    <li className="grid grid-cols-[1fr_auto] items-start gap-x-4 border-b-2 border-black py-4">
      <div><p lang="de" className="text-2xl font-800 leading-tight">{m ? <><span className={`art-${m[1]}`}>{m[1]}</span> {m[2]}</> : v.de}</p><p className="mt-0.5 text-lg">{v.ru}{v.plural && <span className="text-grau-500">, {c.plural} <span lang="de">{v.plural}</span></span>}</p>{v.example && <p lang="de" className="mt-1.5 text-grau-700">{v.example}</p>}</div>
      {v.audio && <button onClick={play} aria-label={c.listen(v.de)} className="grid size-12 place-items-center bg-grau-100 transition-colors hover:bg-gelb active:bg-black active:text-white"><svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9zm13.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5zm-2-7.6v2.2a6 6 0 0 1 0 10.8v2.2a8 8 0 0 0 0-15.2z" /></svg></button>}
    </li>
  );
}

export function LessonPlayer({ id, stepsDone, skillsOpen, first }: { id: string; stepsDone: string[]; skillsOpen: boolean; first?: string }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(''), [done, setDone] = useState(new Set(stepsDone)), [score, setScore] = useState<number | null>(null), [quizOn, setQuizOn] = useState(false);
  const steps: Step[] = ['theorie', 'woerter', 'uebung', ...(d?.skills.map((s) => s.skill) ?? []), 'quiz'];
  const [step, setStep] = useState<Step>((first as Step) || 'theorie');
  const load = useCallback(async () => { setErr(''); try { setD(await learn<Data>(`/api/lessons/${id}`, { method: 'GET' })); } catch (e) { setErr(messageOf(e)); } }, [id]);
  useEffect(() => { void load(); }, [load]);
  if (err) return <div className="sheet"><Failed text={err} retry={() => void load()} /></div>;
  if (!d) return <div className="sheet"><Loading /></div>;
  const mark = (s: Step) => { if (s === 'quiz' || done.has(s)) return; setDone(new Set(done).add(s)); void learn(`/api/lessons/${id}/step`, { body: { step: s } }).catch(() => {}); };
  const go = (s: Step) => { setStep(s); setScore(null); setQuizOn(false); document.getElementById('lesson-top')?.scrollIntoView({ block: 'start' }); };
  const next = () => { mark(step); go(steps[steps.indexOf(step) + 1] ?? 'quiz'); };
  const nextLabel = steps[steps.indexOf(step) + 1] === 'quiz' ? c.toQuiz : c.next;
  const block = d.skills.find((s) => s.skill === step);
  return (
    <div id="lesson-top" className="scroll-mt-20">
      <div role="tablist" className="flex overflow-x-auto [scrollbar-width:none]">
        {steps.map((s) => <button key={s} role="tab" aria-selected={s === step} onClick={() => go(s)} className={`shrink-0 px-4 py-3 font-700 transition-colors ${s === step ? 'bg-white' : done.has(s) ? 'bg-gruen' : 'bg-grau-100 hover:bg-gelb'}`}>{t.app.steps[s]}</button>)}
        {!skillsOpen && <Link href="/pricing" className="shrink-0 bg-black px-4 py-3 font-700 text-white hover:bg-gelb hover:text-black">Hören, Lesen, Schreiben, Sprechen: Pro</Link>}
      </div>
      <div className="sheet min-h-[30rem]" role="tabpanel">
        {step === 'theorie' && <>
          <div className="mb-8 max-w-[70ch] bg-gelb px-5 py-4"><p className="font-750">{c.goals}</p><ul className="mt-1 list-[square] pl-5">{d.goals.map((g) => <li key={g}>{g}</li>)}</ul></div>
          <Markdown className="max-w-[66ch] text-lg">{d.theoryMd}</Markdown>
          <button className="btn mt-10" onClick={next}>{nextLabel}</button>
        </>}
        {step === 'woerter' && <><ul className="grid gap-x-12 md:grid-cols-2">{d.vocabulary.map((v) => <Word key={v.de} v={v} />)}</ul><button className="btn mt-10" onClick={next}>{nextLabel}</button></>}
        {step === 'uebung' && (score === null ? <Runner key="p" list={d.practice} onDone={(n) => { setScore(n); mark('uebung'); }} /> : <div className="grid justify-items-start gap-5 py-6"><h2 className="h2">{c.practiceDone}</h2><p className="text-xl">{c.practiceScore(score, d.practice.length)}</p><button className="btn" onClick={next}>{nextLabel}</button></div>)}
        {block && <SkillTask key={block.id} blockId={block.id} onDone={() => mark(step)} footer={<button className="btn mt-10" onClick={next}>{nextLabel}</button>} />}
        {step === 'quiz' && (quizOn ? <Quiz kind="lesson" lessonId={id} back={{ href: `/levels/${d.level.toLowerCase()}`, label: c.all }} /> : <div className="grid justify-items-start gap-6 py-6"><h2 className="h1">{t.app.steps.quiz}</h2><p className="max-w-[44ch] text-xl">{c.quizIntro}</p><button className="btn btn-lg" onClick={() => setQuizOn(true)}>{c.quizGo}</button></div>)}
      </div>
    </div>
  );
}
