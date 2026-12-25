'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { count, t } from '@/i18n';
import { api, learn, messageOf } from '@/lib/client';
import type { PublicExercise, Skill, SkillContent } from '@/lib/content-types';
import type { Feedback } from '@/lib/feedback';
import { Letters } from '../exercise/Exercise';
import { Runner } from '../exercise/Runner';
import { Meter, useRecorder } from './Recorder';
import { Failed, Loading } from './States';

const c = t.app.skills;
type Block = { id: string; lessonId: string; skill: Skill; audioUrl: string | null; content: SkillContent; exercises: PublicExercise[] };

function Player({ src, slowHint }: { src: string; slowHint: boolean }) {
  const a = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [slow, setSlow] = useState(slowHint), [p, setP] = useState(0);
  useEffect(() => { if (a.current) { a.current.playbackRate = slow ? 0.75 : 1; a.current.preservesPitch = true; } }, [slow]);
  return (
    <div className="bg-black p-5 text-white">
      <audio ref={a} src={src} preload="metadata" onPlay={(e) => { e.currentTarget.playbackRate = slow ? 0.75 : 1; setOn(true); }} onPause={() => setOn(false)} onEnded={() => setOn(false)} onTimeUpdate={(e) => setP(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} />
      <div className="flex flex-wrap items-center gap-3"><button className="btn btn-gelb" onClick={() => (on ? a.current?.pause() : void a.current?.play())}>{on ? c.pause : c.play}</button><button className="btn btn-paper" aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? c.speedNormal : c.speed}</button></div>
      <input type="range" min={0} max={1} step={0.001} value={p} aria-label={c.play} onChange={(e) => { const v = Number(e.target.value); if (a.current?.duration) a.current.currentTime = v * a.current.duration; setP(v); }} className="mt-4 block h-6 w-full cursor-pointer accent-gelb" />
    </div>
  );
}
export function Dialog({ text }: { text: string }) {
  return <div lang="de" className="grid max-w-[68ch] gap-3 text-lg leading-relaxed">{text.split(/\n+/).filter(Boolean).map((l, i) => { const m = /^([A-C]):\s*(.*)$/.exec(l); return <p key={i}>{m ? <><b className="font-800">{m[1]}: </b>{m[2]}</> : l}</p>; })}</div>;
}
/** Правки прямо в тексте ученика: зачёркнуто красным, рядом верный вариант. */
export function Marked({ fb }: { fb: Feedback }) {
  const parts: React.ReactNode[] = []; let rest = fb.text, k = 0;
  const list = fb.corrections.map((x) => ({ ...x, at: fb.text.toLowerCase().indexOf(x.original.toLowerCase()) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
  for (const x of list) { const i = rest.toLowerCase().indexOf(x.original.toLowerCase()); if (i < 0) continue; parts.push(rest.slice(0, i), <span key={k++}><del className="text-rot decoration-2">{rest.slice(i, i + x.original.length)}</del> <ins className="bg-gelb px-1 font-750 no-underline">{x.corrected}</ins></span>); rest = rest.slice(i + x.original.length); }
  return <p lang="de" className="max-w-[68ch] whitespace-pre-wrap text-lg leading-loose">{parts}{rest}</p>;
}
export function FeedbackView({ fb }: { fb: Feedback }) {
  return (
    <div className="grid gap-9">
      <div className="paste grid items-end gap-6 bg-gelb p-6 sm:grid-cols-[auto_1fr] sm:gap-12"><p className="disp num text-8xl leading-[0.8]">{fb.score}</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">{fb.criteria.map((x) => <div key={x.key}><dt className="text-[0.95rem]">{x.label}</dt><dd className="num text-xl font-800">{x.points}<span className="font-500"> / 25</span></dd></div>)}</dl></div>
      <p className="max-w-[62ch] text-xl">{fb.summary}</p>
      <div>{fb.notes && <h3 className="mb-3 text-xl font-800">{c.heard}</h3>}<Marked fb={fb} /></div>
      <div><h3 className="text-xl font-800">{c.corrections}</h3>{fb.corrections.length === 0 ? <p className="mt-2">{c.clean}</p> : <ul className="mt-3 grid gap-4">{fb.corrections.map((x, i) => <li key={i} className="max-w-[62ch]"><p lang="de" className="text-lg"><del className="text-rot">{x.original}</del> <b className="font-800">{x.corrected}</b></p><p className="text-grau-700">{x.explanation}</p></li>)}</ul>}</div>
      {!!fb.notes?.length && <div><h3 className="text-xl font-800">{c.notes}</h3><ul className="mt-2 list-[square] pl-5">{fb.notes.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {fb.improved && <details><summary className="text-xl font-800">{c.improved}</summary><p lang="de" className="mt-3 max-w-[68ch] whitespace-pre-wrap text-lg">{fb.improved}</p></details>}
      <p className="text-grau-500">{c.score}</p>
    </div>
  );
}

function Task({ content }: { content: SkillContent }) {
  return <>{content.task && <p className="max-w-[62ch] whitespace-pre-line text-xl">{content.task}</p>}{!!content.hints?.length && <details className="mt-4"><summary className="font-700">{c.hints}</summary><ul lang="de" className="mt-2 list-[square] pl-5">{content.hints.map((h) => <li key={h}>{h}</li>)}</ul></details>}</>;
}
function Schreiben({ b, onDone }: { b: Block; onDone?: () => void }) {
  const key = `schreiben:${b.id}`, area = useRef<HTMLTextAreaElement>(null), [text, setText] = useState(''), [fb, setFb] = useState<Feedback | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  useEffect(() => { try { setText(localStorage.getItem(key) ?? ''); } catch { /* приватный режим */ } }, [key]);
  const put = (v: string) => { setText(v); try { localStorage.setItem(key, v); } catch { /* приватный режим */ } };
  const n = text.trim() ? text.trim().split(/\s+/).length : 0;
  const send = async () => { setBusy(true); setErr(''); try { setFb(await api<Feedback>('/api/skills/schreiben', { body: { blockId: b.id, text } })); onDone?.(); } catch (e) { setErr(messageOf(e)); } finally { setBusy(false); } };
  if (fb) return <div className="mt-8"><FeedbackView fb={fb} /><button className="btn btn-paper mt-8" onClick={() => setFb(null)}>{c.retry}</button></div>;
  return (
    <div className="mt-6 grid max-w-3xl gap-3">
      <textarea ref={area} lang="de" rows={9} value={text} onChange={(e) => put(e.target.value)} maxLength={6000} spellCheck={false} aria-label={c.yourText} placeholder={c.yourText} className="field text-lg leading-relaxed" />
      <div className="flex flex-wrap items-center justify-between gap-3"><Letters target={area} /><p className="num font-600">{c.count(count(n, ['слово', 'слова', 'слов']))}{b.content.words && <span className="text-grau-500">. {c.words(...b.content.words)}</span>}</p></div>
      {err && <p role="alert" className="font-650 text-rot">{err}</p>}
      <button className={`btn justify-self-start ${busy ? 'wait' : ''}`} disabled={busy || n < 3} onClick={send}>{busy ? c.checking : c.send}</button>
    </div>
  );
}
function Sprechen({ b, onDone }: { b: Block; onDone?: () => void }) {
  const max = Math.min(b.content.seconds ? b.content.seconds + 30 : 120, 120), r = useRecorder(max), [fb, setFb] = useState<Feedback | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [url, setUrl] = useState('');
  useEffect(() => { if (!r.blob) { setUrl(''); return; } const u = URL.createObjectURL(r.blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [r.blob]);
  const send = async () => { if (!r.blob) return; setBusy(true); setErr(''); const f = new FormData(); f.set('blockId', b.id); f.set('audio', r.blob, 'answer'); try { setFb(await api<Feedback>('/api/skills/sprechen', { body: f })); onDone?.(); } catch (e) { setErr(messageOf(e)); } finally { setBusy(false); } };
  if (fb) return <div className="mt-8"><FeedbackView fb={fb} /><button className="btn btn-paper mt-8" onClick={() => { setFb(null); r.cancel(); }}>{c.again}</button></div>;
  return (
    <div className="mt-7 grid justify-items-start gap-4">
      {r.state === 'rec' && <Meter level={r.level} secs={r.secs} max={max} />}
      {r.state === 'ready' && url && <audio controls src={url} className="w-full max-w-md" />}
      {(r.err || err) && <p role="alert" className="max-w-[56ch] font-650 text-rot">{r.err || err}</p>}
      <div className="flex flex-wrap gap-3">
        {r.state === 'idle' && <button className="btn btn-lg" onClick={() => void r.start()}>{c.rec}</button>}
        {r.state === 'rec' && <button className="btn btn-lg" onClick={r.stop}>{c.stop}</button>}
        {r.state === 'ready' && <><button className={`btn btn-lg ${busy ? 'wait' : ''}`} disabled={busy} onClick={send}>{busy ? c.listening : c.sendRec}</button><button className="btn btn-paper btn-lg" disabled={busy} onClick={() => void r.start()}>{c.again}</button></>}
      </div>
    </div>
  );
}
function Reception({ b, onDone }: { b: Block; onDone?: () => void }) {
  const [text, setText] = useState(b.content.text ?? ''), [err, setErr] = useState(''), [res, setRes] = useState<number | null>(null);
  const show = async () => { try { setText((await api<{ text: string }>(`/api/skills/${b.id}/transcript`, { method: 'GET' })).text); setErr(''); } catch (e) { setErr(messageOf(e)); } };
  useEffect(() => { if (b.skill === 'hoeren' && !b.audioUrl) void show(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
      <div className="grid gap-5 lg:sticky lg:top-24">
        {b.skill === 'hoeren' && b.audioUrl && <Player src={b.audioUrl} slowHint={/^a[0-2]/.test(b.lessonId)} />}
        {text ? <Dialog text={text} /> : b.skill === 'hoeren' && <button className="btn btn-paper justify-self-start" onClick={show}>{c.transcript}</button>}
        {err && <p role="alert" className="font-600">{err}</p>}
      </div>
      {res === null ? <Runner narrow list={b.exercises} onDone={(n) => { setRes(n); onDone?.(); }} /> : <p className="disp text-5xl">{t.app.practice.done(res, b.exercises.length)}</p>}
    </div>
  );
}
export function SkillTask({ blockId, onDone, footer }: { blockId: string; onDone?: () => void; footer?: React.ReactNode }) {
  const [b, setB] = useState<Block | null>(null), [err, setErr] = useState('');
  const load = useCallback(async () => { setErr(''); try { setB(await learn<Block>(`/api/skills/${blockId}`, { method: 'GET' })); } catch (e) { setErr(messageOf(e)); } }, [blockId]);
  useEffect(() => { void load(); }, [load]);
  if (err) return <Failed text={err} retry={() => void load()} />;
  if (!b) return <Loading />;
  return (
    <section>
      <h2 className="h2 mb-6" lang="de">{b.content.title}</h2>
      {b.skill === 'schreiben' || b.skill === 'sprechen' ? <><Task content={b.content} />{b.skill === 'schreiben' ? <Schreiben b={b} onDone={onDone} /> : <Sprechen b={b} onDone={onDone} />}</> : <Reception b={b} onDone={onDone} />}
      {footer && <div>{footer}</div>}
    </section>
  );
}
