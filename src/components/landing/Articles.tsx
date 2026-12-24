'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Fill } from '@/components/Fill';
import { t } from '@/i18n';

const c = t.landing.articles;
const PAPER = { der: 'bg-blau', die: 'bg-pink', das: 'bg-gruen' } as const;
type Art = keyof typeof PAPER;

const SHAPES: Record<Art, React.ReactNode> = {
  der: <path d="M150 20c62 0 108 74 108 160 0 74-34 124-76 144-10 5-13 14-12 26l22 500c1 28-17 50-42 50s-43-22-42-50l22-500c1-12-2-21-12-26-42-20-76-70-76-144C42 94 88 20 150 20z" />,
  die: <path d="M56 24h34v190c0 12 16 12 16 0V24h30v190c0 12 28 12 28 0V24h30v190c0 12 16 12 16 0V24h34v240c0 58-34 86-62 98-10 5-13 12-12 24l22 464c1 28-17 50-42 50s-43-22-42-50l22-464c1-12-2-19-12-24-28-12-62-40-62-98z" />,
  das: <path d="M104 24c78 60 118 190 112 350-1 34-12 56-34 66-8 4-11 10-10 20l20 390c1 28-17 50-42 50s-46-22-46-50z" />,
};

export function Articles() {
  const [i, setI] = useState(0), [pick, setPick] = useState<Art | null>(null), [score, setScore] = useState(0);
  const word = c.words[i], done = i >= c.words.length;
  const choose = (a: Art) => { if (pick) return; setPick(a); if (a === word.article) setScore(score + 1); };
  return (
    <section className="relative z-1 bg-white pt-24 sm:pt-32">
      <div className="wrap grid items-end gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
        <Fill lines={c.lines} fit={[[22, 41.7], [19, 70.5, 2], [27, 43.2, 3]]} />
        <p className="max-w-[44ch] text-xl leading-normal">{c.text}</p>
      </div>
      <div className="mt-14 grid grid-cols-3 sm:mt-20">
        {c.things.map((x, n) => (
          <figure key={x.article} className={`cq relative overflow-hidden ${PAPER[x.article]}`} style={{ aspectRatio: '1 / 1.55' }}>
            <p className="disp fill px-[6cqw] pt-[7cqw]" style={{ fontSize: `${[34, 39, 34][n]}cqw`, fontStretch: '151%' }}>{x.article}</p>
            <svg viewBox="0 0 300 920" aria-hidden="true" className="rise absolute inset-x-0 bottom-[17cqw] mx-auto h-[62%]" style={{ '--d': `${[14, 30, 46][n]}%` } as React.CSSProperties}>{SHAPES[x.article]}</svg>
            <figcaption className="absolute inset-x-[6cqw] bottom-[4cqw] flex flex-wrap justify-between gap-x-2 text-[clamp(0.8rem,5.6cqw,1.5rem)] font-750 leading-tight"><span lang="de">{x.article} {x.noun}</span><span>{x.ru}</span></figcaption>
          </figure>
        ))}
      </div>
      <div className="wrap py-16 sm:py-24">
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.5fr]">
          <div>
            <h3 className="text-3xl font-800 leading-tight">{c.gameTitle}</h3>
            <p className="mt-2 text-lg text-grau-700">{c.gameHint}</p>
          </div>
          <div className="min-h-[19rem]">
            {done ? (
              <div>
                <p className="disp text-5xl">{c.score(score, c.words.length)}</p>
                <p className="mt-4 max-w-[46ch] text-lg">{score >= 5 ? c.end.good : c.end.bad}</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/register?test=1" className="btn" transitionTypes={['turn']}>{c.test}</Link>
                  <button className="btn btn-paper" onClick={() => { setI(0); setPick(null); setScore(0); }}>{c.again}</button>
                </div>
              </div>
            ) : (
              <>
                <p className="flex flex-wrap items-baseline gap-x-5"><span lang="de" className="disp text-[clamp(3rem,8vw,6.5rem)]" style={{ fontStretch: '100%' }}>{word.noun}</span><span className="text-xl">{word.ru}</span></p>
                <div className="mt-6 grid max-w-xl grid-cols-3 gap-2">
                  {(['der', 'die', 'das'] as const).map((a) => {
                    const state = !pick ? '' : a === word.article ? 'is-right' : a === pick ? 'is-wrong' : 'is-off';
                    return <button key={a} lang="de" aria-disabled={!!pick} onClick={() => choose(a)} className={`art-btn ${PAPER[a]} ${state}`}>{a}</button>;
                  })}
                </div>
                <div aria-live="polite" className="mt-5 min-h-24">
                  {pick && (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                      <p className="max-w-[40ch] text-lg"><b>{pick === word.article ? c.right : c.wrong}</b> {word.why}</p>
                      <button className="btn btn-sm" onClick={() => { setI(i + 1); setPick(null); }}>{c.next}</button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
