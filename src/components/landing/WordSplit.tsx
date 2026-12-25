'use client';

import { startTransition, useState, ViewTransition } from 'react';
import { t } from '@/i18n';

const c = t.landing.word;
const FIT = [[22, 52], [33, 102.5], [17.5, 76.2]] as const;

/** Слово в одну строку раскладывается на три части, и каждая сама заполняет строку. */
export function WordSplit() {
  const [open, setOpen] = useState(false);
  return (
    <section className="relative z-1 bg-gelb py-20 sm:py-28">
      <div className="wrap">
        <div role="img" className="cq" lang="de" aria-label={c.whole}>
          <div className={open ? '' : 'whitespace-nowrap'} aria-hidden="true">
            {c.parts.map((p, i) => (
              <div key={p.de} className={open ? `relative ${i ? 'mt-[4.4cqw]' : ''}` : 'inline'}>
                <ViewTransition name={`word-${i}`} share="word" default="word">
                  <span className={`disp ${open ? 'fill' : 'inline-block leading-none'}`} style={open ? { fontSize: `${FIT[i][0]}cqw`, fontStretch: `${FIT[i][1]}%` } : { fontSize: '8.6cqw', fontStretch: '40%' }}>{p.de}</span>
                </ViewTransition>
                {open && <p className="paste mt-[1.2cqw] text-lg font-700 sm:text-2xl"><span>{p.base}</span><span lang="ru">, {p.ru}</span></p>}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-10 grid gap-6 sm:mt-14 lg:grid-cols-[1fr_1.3fr]">
          <h2 className="max-w-[18ch] text-[clamp(1.75rem,3.4vw,2.75rem)] font-800 leading-[1.08]">{c.title}</h2>
          <div>
            <p className="max-w-[54ch] text-xl">{c.text}</p>
            <button className="btn mt-6" aria-expanded={open} onClick={() => startTransition(() => setOpen(!open))}>{open ? c.join : c.split}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
