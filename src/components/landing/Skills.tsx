'use client';

import { useRef, useState } from 'react';
import { t } from '@/i18n';

const c = t.landing.skills;
const ROWS = [['hoeren', 'bg-orange'], ['lesen', 'bg-blau'], ['schreiben', 'bg-pink'], ['sprechen', 'bg-gruen']] as const;

function Hoeren() {
  const it = c.items.hoeren, audio = useRef<HTMLAudioElement>(null), [heard, setHeard] = useState(false);
  return (
    <div>
      <audio ref={audio} src="/audio/demo.mp3" preload="none" onEnded={() => setHeard(true)} />
      <button className="btn" onClick={() => { void audio.current?.play(); setHeard(true); }}>{it.play}</button>
      {heard && <p className="paste mt-5 max-w-[46ch] text-xl"><span lang="de" className="block font-750">{it.transcript}</span>{it.transcriptRu}</p>}
    </div>
  );
}
function Lesen() {
  const it = c.items.lesen, [w, setW] = useState(3);
  return (
    <div>
      <p lang="de" className="flex flex-wrap gap-x-[0.3em] text-2xl font-750 leading-relaxed sm:text-4xl">
        {it.words.map(([de], i) => <button key={de} aria-pressed={w === i} onClick={() => setW(i)} className={`underline decoration-dotted decoration-2 underline-offset-8 ${w === i ? 'bg-black text-white' : ''} px-1`}>{de}</button>)}
      </p>
      <p aria-live="polite" className="mt-3 text-xl">{it.words[w][1]}</p>
    </div>
  );
}
function Schreiben() {
  const it = c.items.schreiben;
  return (
    <div>
      <p lang="de" className="text-2xl font-750 leading-relaxed sm:text-4xl">{it.before} <del className="decoration-[4px]">{it.wrong}</del> <ins className="bg-white px-2 no-underline">{it.right}</ins> {it.after}</p>
      <p className="mt-3 text-xl">{it.note}</p>
    </div>
  );
}
function Sprechen() {
  const bars = [18, 42, 70, 96, 60, 34, 78, 100, 88, 46, 22, 54, 82, 64, 30, 12, 40, 72, 90, 58, 26, 66, 48, 20];
  return (
    <div>
      <div className="flex h-24 items-center gap-1.5" aria-hidden="true">{bars.map((h, i) => <i key={i} className={`w-2 ${i > 6 && i < 10 ? 'bg-white' : 'bg-black'}`} style={{ height: `${h}%` }} />)}</div>
      <p className="mt-4 max-w-[46ch] text-xl">{c.items.sprechen.note}</p>
    </div>
  );
}
const DEMO = { hoeren: <Hoeren />, lesen: <Lesen />, schreiben: <Schreiben />, sprechen: <Sprechen /> };

export function Skills() {
  const [open, setOpen] = useState<string>('hoeren');
  return (
    <section className="relative z-1">
      <div className="bg-white"><div className="wrap flex flex-wrap items-baseline justify-between gap-4 pb-8 pt-20"><h2 className="text-[clamp(1.75rem,3.4vw,2.75rem)] font-800 leading-[1.08]">{c.title}</h2><p className="text-lg">{c.text}</p></div></div>
      {ROWS.map(([key, bg]) => {
        const it = c.items[key], on = open === key;
        return (
          <div key={key} className={bg}>
            <h3><button className="wrap flex w-full items-baseline justify-between gap-6 pb-3 pt-6 text-left" aria-expanded={on} aria-controls={`sk-${key}`} onClick={() => setOpen(on ? '' : key)}>
              <span lang="de" className="disp skill-word text-[clamp(3rem,13vw,11rem)]" data-on={on}>{it.de}</span><span className="text-xl font-650">{it.ru}</span>
            </button></h3>
            <div id={`sk-${key}`} className="grid transition-[grid-template-rows] duration-400 ease-out" style={{ gridTemplateRows: on ? '1fr' : '0fr' }} inert={!on}>
              <div className="overflow-hidden"><div className="wrap grid gap-8 pb-14 pt-6 lg:grid-cols-[1fr_1.4fr] lg:gap-16"><p className="max-w-[44ch] text-lg">{it.text}</p>{DEMO[key]}</div></div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
