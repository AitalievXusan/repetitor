'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { api, learnRaw, messageOf } from '@/lib/client';
import { Markdown } from '../Markdown';
import { Meter, useRecorder } from './Recorder';

const c = t.app.tutor;
type Msg = { role: 'user' | 'model'; content: string; ru?: string; note?: string; voice?: boolean };
/** Ответ читает голос браузера: модель отвечает только текстом. */
function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.95;
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('de')); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
export function Tutor({ initial, thread, lesson, voice }: { initial: Msg[]; thread?: string; lesson?: string; voice: boolean }) {
  const [list, setList] = useState<Msg[]>(initial), [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), id = useRef(thread), end = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null), ac = useRef<AbortController | null>(null), r = useRecorder(60), sent = useRef<Blob | null>(null);
  useEffect(() => { if (list.length) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [list, busy]);
  useEffect(() => () => { ac.current?.abort(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }, []);
  const send = async (raw: string) => {
    const msg = raw.trim(); if (!msg || busy) return;
    setBusy(true); setErr(''); setText(''); setList((l) => [...l, { role: 'user', content: msg }]); ac.current = new AbortController();
    try {
      const res = await learnRaw('/api/tutor/chat', { body: { text: msg, threadId: id.current, lessonId: id.current ? undefined : lesson }, signal: ac.current.signal });
      id.current = res.headers.get('X-Thread') ?? id.current;
      const rd = res.body!.pipeThrough(new TextDecoderStream()).getReader(); let full = '';
      setList((l) => [...l, { role: 'model', content: '' }]);
      for (;;) { const { done, value } = await rd.read(); if (done) break; full += value; const now = full; setList((l) => [...l.slice(0, -1), { role: 'model', content: now }]); }
    } catch (e) { if ((e as Error).name !== 'AbortError') { setErr(messageOf(e)); setList((l) => (l.at(-1)?.role === 'user' ? l.slice(0, -1) : l)); setText(msg); } }
    finally { setBusy(false); area.current?.focus(); }
  };
  useEffect(() => {
    if (!r.blob || sent.current === r.blob) return; sent.current = r.blob;
    void (async () => {
      setBusy(true); setErr(''); const f = new FormData(); f.set('audio', r.blob!, 'say'); if (id.current) f.set('threadId', id.current);
      try { const a = await api<{ threadId: string; transcript: string; reply: string; translation: string; note: string }>('/api/tutor/voice', { body: f }); id.current = a.threadId; setList((l) => [...l, { role: 'user', content: a.transcript, voice: true }, { role: 'model', content: a.reply, ru: a.translation, note: a.note, voice: true }]); speak(a.reply); }
      catch (e) { setErr(messageOf(e)); } finally { setBusy(false); r.cancel(); }
    })();
  }, [r.blob]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid gap-5">
      {list.length === 0 ? (
        <div className="sheet"><p className="max-w-[44ch] text-xl">{c.empty}</p><ul className="mt-6 grid max-w-2xl gap-2">{c.starters.map((q) => <li key={q}><button className="choice" disabled={busy} onClick={() => void send(q)}>{q}</button></li>)}</ul></div>
      ) : (
        <div className="grid gap-3 text-lg" aria-live="polite">{list.map((m, i) => m.role === 'user'
          ? <p key={i} className="paste max-w-[min(52ch,88%)] justify-self-end whitespace-pre-wrap bg-black px-5 py-3.5 text-white">{m.content}</p>
          : <div key={i} className="paste max-w-[min(62ch,94%)] justify-self-start bg-white px-5 py-4">{m.content ? <Markdown>{m.content}</Markdown> : <span className="wait">{c.typing}</span>}{m.note && <p className="mt-3 bg-gelb px-3 py-2">{m.note}</p>}{m.voice && <div className="mt-3 flex flex-wrap items-start gap-4"><button className="link font-650" onClick={() => speak(m.content)}>{c.say}</button>{m.ru && <details><summary className="font-650">{c.ru}</summary><p className="mt-1">{m.ru}</p></details>}</div>}</div>)}
          {busy && list.at(-1)?.role === 'user' && <p className="wait justify-self-start bg-white px-5 py-4">{c.typing}</p>}
        </div>
      )}
      <div ref={end} className="scroll-mb-64" />
      <form className="sticky bottom-20 z-10 grid gap-3 bg-gelb p-4 sm:p-5 lg:bottom-4" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        {(err || r.err) && <p role="alert" className="font-650 text-[#a11505]">{err || r.err}</p>}
        {r.state === 'rec' ? <div className="flex flex-wrap items-center justify-between gap-4"><Meter level={r.level} secs={r.secs} /><div className="flex gap-2"><button type="button" className="btn" onClick={r.stop}>{c.voiceStop}</button><button type="button" className="btn btn-paper" onClick={r.cancel}>{c.voiceCancel}</button></div></div> : <>
          <textarea ref={area} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} aria-label={c.placeholder} placeholder={c.placeholder} className="field resize-none text-lg" />
          <div className="flex items-center justify-between gap-3">{voice ? <button type="button" className="btn btn-paper !px-4" disabled={busy} onClick={() => void r.start()}>{c.voice}</button> : <Link href="/pricing" className="link font-600">{c.voicePro}</Link>}{busy ? <button type="button" className="btn !px-5" onClick={() => ac.current?.abort()}>{c.stop}</button> : <button className="btn !px-5" disabled={!text.trim()}>{c.send}</button>}</div></>}
      </form>
      <p className="text-grau-700">{c.disclaimer}{!voice && ` ${c.limitNote}`}</p>
    </div>
  );
}
