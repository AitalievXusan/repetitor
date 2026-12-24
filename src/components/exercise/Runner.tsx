'use client';
import { useState } from 'react';
import { t } from '@/i18n';
import type { PublicExercise } from '@/lib/content-types';
import { Exercise } from './Exercise';

/** Лента: оторванные хвостики показывают, сколько пройдено и как. */
export function Strip({ marks, at, total }: { marks: (boolean | undefined)[]; at: number; total: number }) {
  return <div className="flex gap-1" role="img" aria-label={t.app.ex.of(Math.min(at + 1, total), total)}>{Array.from({ length: total }, (_, i) => <span key={i} className={`h-2.5 flex-1 transition-colors duration-300 ${marks[i] === true ? 'bg-gruen' : marks[i] === false ? 'bg-rot' : i === at ? 'bg-black' : 'bg-grau-100'}`} />)}</div>;
}
export function Runner({ list, runId, done = [], onDone, lastLabel, narrow }: { narrow?: boolean; list: PublicExercise[]; runId?: string; done?: { id: string; ok: boolean }[]; onDone: (right: number) => void; lastLabel?: string }) {
  const [marks, setMarks] = useState<(boolean | undefined)[]>(() => list.map((e) => done.find((d) => d.id === e.id)?.ok)), [at, setAt] = useState(() => { const i = list.findIndex((e) => !done.some((d) => d.id === e.id)); return i < 0 ? list.length - 1 : i; });
  const go = () => { let n = at + 1; while (n < list.length && marks[n] !== undefined) n++; if (n < list.length) setAt(n); else onDone(marks.filter(Boolean).length); };
  return (
    <div>
      <Strip marks={marks} at={at} total={list.length} />
      <div className="mt-8"><Exercise key={list[at].id} ex={list[at]} runId={runId} onAnswered={(ok) => setMarks((m) => m.map((x, i) => (i === at ? ok : x)))} onNext={go} narrow={narrow} last={at === list.length - 1 ? lastLabel : undefined} /></div>
    </div>
  );
}
