'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '@/i18n';
import { learn, messageOf } from '@/lib/client';
import type { GradeResult, PublicExercise, SubmittedAnswer } from '@/lib/content-types';

const c = t.app.ex;
const PAPER = { der: 'bg-blau', die: 'bg-pink', das: 'bg-gruen' } as const;
const hash = (s: string) => [...s].reduce((a, x) => (a * 31 + x.charCodeAt(0)) >>> 0, 7);
const shuffle = <T,>(list: T[], seed: string) => list.map((x, i) => [hash(`${seed}:${i}`), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/** Кнопки для букв, которых нет в русской раскладке. */
export function Letters({ target }: { target: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null> }) {
  const put = (ch: string) => {
    const el = target.current; if (!el) return;
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    el.focus(); el.setRangeText(ch, a, b, 'end'); el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  return <div className="flex gap-1" role="group" aria-label={c.letters}>{['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((ch) => <button key={ch} type="button" lang="de" onClick={() => put(ch)} className="grid size-11 place-items-center bg-grau-100 text-lg font-700 transition-colors hover:bg-gelb">{ch}</button>)}</div>;
}
function Gap({ q, value }: { q: string; value?: string }) {
  const [a, b] = q.split('___');
  if (b === undefined) return <>{q}</>;
  return <>{a}<span className={`mx-1 inline-block min-w-[2.6em] border-b-4 border-current text-center ${value ? '' : 'text-transparent'}`}>{value || '___'}</span>{b}</>;
}

export function Exercise({ ex, runId, answerUrl, silent, onAnswered, onNext, last, narrow }: {
  ex: PublicExercise; runId?: string; answerUrl?: string; /** Тест на уровень: без разбора, сразу дальше. */ silent?: boolean;
  onAnswered?: (ok: boolean) => void; onNext: () => void; last?: string; /** Узкая колонка: разбор под заданием, а не справа. */ narrow?: boolean;
}) {
  const { type, prompt } = ex, input = useRef<HTMLInputElement>(null), next = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState(''), [index, setIndex] = useState<number | null>(null), [order, setOrder] = useState<number[]>([]), [art, setArt] = useState<string | null>(null);
  const [left, setLeft] = useState<string | null>(null), [pairs, setPairs] = useState<Record<string, string>>({});
  const [res, setRes] = useState<GradeResult | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [more, setMore] = useState(''), [asking, setAsking] = useState(false);
  const words = useMemo(() => shuffle(prompt.words ?? [], ex.id), [prompt.words, ex.id]), right = useMemo(() => shuffle(prompt.right ?? [], ex.id), [prompt.right, ex.id]);
  useEffect(() => { if (res) next.current?.focus({ preventScroll: true }); }, [res]);

  const send = async (a: SubmittedAnswer) => {
    if (busy || res) return;
    setBusy(true); setErr('');
    try {
      if (silent) { await learn(answerUrl!, { body: { runId, exerciseId: ex.id, ...a } }); onNext(); return; }
      const r = await learn<GradeResult>(`/api/exercises/${ex.id}/answer`, { body: { runId, answer: a } });
      setRes(r); onAnswered?.(r.correct);
    } catch (e) { setErr(messageOf(e)); if (type === 'single_choice') setIndex(null); if (type === 'article') setArt(null); }
    finally { setBusy(false); }
  };
  const ask = async () => { setAsking(true); try { setMore((await learn<{ text: string }>(`/api/exercises/${ex.id}/explain`)).text); } catch (e) { setMore(messageOf(e)); } finally { setAsking(false); } };
  const correctIndex = res && prompt.options ? prompt.options.indexOf(res.solution) : -1;
  const ready = type === 'gap_fill' || type === 'translate' ? text.trim() !== '' : type === 'word_order' ? order.length === words.length : type === 'match' ? Object.keys(pairs).length === (prompt.left?.length ?? 0) : false;
  const submit = () => void send(type === 'word_order' ? { words: order.map((i) => words[i]) } : type === 'match' ? { pairs } : { text });
  const isGap = prompt.q.includes('___');

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (res) onNext(); else if (ready) submit(); }} className={`grid min-h-[22rem] content-start gap-x-14 ${silent || narrow ? '' : 'lg:grid-cols-[1fr_minmax(0,25rem)]'}`}>
      <div>
      {type !== 'single_choice' && <p className="mb-3 font-600 text-grau-500">{type === 'translate' ? c.translate : type === 'word_order' ? c.build : type === 'match' ? c.match : type === 'article' ? c.article : c.gap}</p>}
      {type === 'article' ? <p className="disp text-[clamp(2.6rem,9vw,5.5rem)]" lang="de">{prompt.q}</p>
        : type !== 'match' && <p className={`max-w-[34ch] text-2xl font-700 leading-snug sm:text-[1.75rem] ${type === 'word_order' ? '!text-xl !font-550' : ''}`} lang={isGap ? 'de' : undefined}><Gap q={prompt.q} value={index !== null ? prompt.options?.[index] : type === 'gap_fill' ? text : undefined} /></p>}

      <div className="mt-6">
        {type === 'single_choice' && <div className="grid max-w-xl gap-2">{prompt.options?.map((o, i) => <button key={i} type="button" disabled={busy || !!res} aria-pressed={!res && index === i} onClick={() => { setIndex(i); void send({ index: i }); }} className={`choice ${res ? (i === correctIndex ? 'is-right' : i === index ? 'is-wrong' : 'is-off') : ''}`}>{o}</button>)}</div>}
        {type === 'article' && <div className="grid max-w-xl grid-cols-3 gap-2">{(['der', 'die', 'das'] as const).map((a) => <button key={a} type="button" lang="de" disabled={busy || !!res} onClick={() => { setArt(a); void send({ article: a }); }} className={`art-btn ${PAPER[a]} ${res ? (res.solution.startsWith(`${a} `) ? 'is-right' : a === art ? 'is-wrong' : 'is-off') : ''}`}>{a}</button>)}</div>}
        {(type === 'gap_fill' || type === 'translate') && (
          <div className="grid max-w-xl gap-3">
            <input ref={input} lang="de" value={text} onChange={(e) => setText(e.target.value)} readOnly={!!res} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={400} aria-label={c.placeholder} placeholder={c.placeholder} className="field !min-h-14 text-xl font-600" />
            {!res && <Letters target={input} />}
          </div>
        )}
        {type === 'word_order' && (
          <div className="max-w-2xl">
            <p lang="de" className="flex min-h-16 flex-wrap content-start items-start gap-2 border-b-4 border-black pb-3">{order.map((i, at) => <button key={i} type="button" disabled={!!res} onClick={() => setOrder(order.filter((_, k) => k !== at))} className="paste bg-gelb px-3.5 py-2 text-xl font-700">{words[i]}</button>)}</p>
            <p lang="de" className="mt-4 flex flex-wrap gap-2">{words.map((w, i) => <button key={i} type="button" disabled={order.includes(i) || !!res} onClick={() => setOrder([...order, i])} className="bg-black px-3.5 py-2 text-xl font-700 text-white transition-opacity hover:bg-grau-700 disabled:opacity-15">{w}</button>)}</p>
          </div>
        )}
        {type === 'match' && (
          <div className="grid max-w-2xl grid-cols-2 gap-x-4 gap-y-2">
            <div className="grid content-start gap-2" lang="de">{prompt.left?.map((l) => <button key={l} type="button" disabled={!!res} aria-pressed={left === l} onClick={() => setLeft(left === l ? null : l)} className="choice !text-lg">{l}{pairs[l] && <span lang="ru" className="block text-[0.95rem] font-550 opacity-70">{pairs[l]}</span>}</button>)}</div>
            <div className="grid content-start gap-2">{right.map((r) => { const owner = Object.keys(pairs).find((k) => pairs[k] === r); return <button key={r} type="button" disabled={!!res} onClick={() => { if (owner) { const p = { ...pairs }; delete p[owner]; if (left) p[left] = r; setPairs(p); } else if (left) setPairs({ ...pairs, [left]: r }); setLeft(null); }} className={`choice !text-lg ${owner ? 'opacity-35' : ''}`}>{r}</button>; })}</div>
          </div>
        )}
      </div>

      </div>
      <div aria-live="polite" className={`mt-7 ${res ? 'lg:mt-2' : 'lg:col-start-1'}`}>
        {err && <p className="mb-4 font-650 text-rot">{err}</p>}
        {res ? (
          <div className="grid gap-4">
            <p lang="de"><span className={`stamp text-3xl sm:text-4xl ${res.correct ? 'text-das' : 'text-rot'}`}>{res.correct ? c.right : c.wrong}</span></p>
            {!res.correct && type !== 'single_choice' && type !== 'article' && <p className="text-lg">{c.answer} <b lang="de" className="font-800">{res.solution}</b></p>}
            {res.note && <p className="max-w-[56ch] font-600">{res.note}</p>}
            <p className="max-w-[56ch] text-lg">{res.explanation}</p>
            {more && <p className="paste max-w-[60ch] whitespace-pre-line bg-gelb px-5 py-4">{more.replace(/\*\*/g, '')}</p>}
            <div className="flex flex-wrap gap-3"><button ref={next} className="btn">{last ?? c.next}</button>{!res.correct && !more && <button type="button" className={`btn btn-paper ${asking ? 'wait' : ''}`} disabled={asking} onClick={ask}>{asking ? c.explaining : c.explain}</button>}</div>
          </div>
        ) : (type !== 'single_choice' && type !== 'article' && (
          <div className="flex gap-3"><button className="btn" disabled={!ready || busy}>{c.check}</button>{type === 'word_order' && order.length > 0 && <button type="button" className="btn btn-paper" onClick={() => setOrder([])}>{c.clear}</button>}</div>
        ))}
        {silent && !res && <button type="button" className="link mt-5 block font-600" disabled={busy} onClick={() => void send(type === 'single_choice' ? { index: 99 } : { text: '-' })}>{t.auth.onboarding.skip}</button>}
      </div>
    </form>
  );
}
