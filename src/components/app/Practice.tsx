'use client';
import { useCallback, useEffect, useState } from 'react';
import { t } from '@/i18n';
import { learn, messageOf } from '@/lib/client';
import type { PublicExercise } from '@/lib/content-types';
import { topicLabel } from '@/lib/topics';
import { Quiz } from '../exercise/Quiz';
import { Runner } from '../exercise/Runner';
import { Failed, Loading } from './States';

const c = t.app.practice;
export function Trainer({ topics, start }: { topics: string[]; start?: string }) {
  const [topic, setTopic] = useState(start && topics.includes(start) ? start : ''), [set, setSet] = useState<{ topic: string | null; exercises: PublicExercise[] } | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [right, setRight] = useState<number | null>(null), [n, setN] = useState(0);
  const load = useCallback(async (tp: string) => { setBusy(true); setErr(''); setRight(null); setSet(null); try { setSet(await learn('/api/practice', { body: { topic: tp || undefined } })); setN((x) => x + 1); } catch (e) { setErr(messageOf(e)); } finally { setBusy(false); } }, []);
  useEffect(() => { if (start && topics.includes(start)) void load(start); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <Failed text={err} retry={() => void load(topic)} />;
  if (busy) return <Loading />;
  if (set && right === null) return set.exercises.length ? <><p className="mb-6 text-lg font-700">{set.topic ? c.about(topicLabel(set.topic)) : c.mixed}</p><Runner key={n} list={set.exercises} onDone={setRight} /></> : <Failed text={c.empty} retry={() => setSet(null)} />;
  return (
    <div className="grid justify-items-start gap-6">
      {right !== null && <p className="disp text-6xl">{c.done(right, set!.exercises.length)}</p>}
      {right === null && <p className="max-w-[48ch] text-lg">{c.trainerText}</p>}
      <label className="grid w-full max-w-md gap-1.5 font-650">{c.topic}<select className="field font-500" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">{c.any}</option>{topics.map((x) => <option key={x} value={x}>{topicLabel(x)}</option>)}</select></label>
      <button className="btn btn-lg" onClick={() => void load(topic)}>{right === null ? c.go : c.more}</button>
    </div>
  );
}
export function PracticeTabs({ topics, topic, daily }: { topics: string[]; topic?: string; daily: boolean }) {
  const [tab, setTab] = useState<'daily' | 'trainer'>(topic || !daily ? 'trainer' : 'daily');
  return (
    <>
      <div role="tablist" className="flex">{(['daily', 'trainer'] as const).map((x) => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`px-5 py-3.5 text-lg font-750 transition-colors ${tab === x ? 'bg-white' : 'bg-grau-100 hover:bg-gelb'}`}>{x === 'daily' ? c.daily : c.trainer}</button>)}</div>
      <div className="sheet min-h-[32rem]" role="tabpanel">{tab === 'daily' ? <Quiz kind="daily" back={{ href: '/dashboard', label: t.app.nav.today }} /> : <Trainer topics={topics} start={topic} />}</div>
    </>
  );
}
