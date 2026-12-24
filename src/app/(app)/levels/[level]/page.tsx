import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ViewTransition } from 'react';
import { MakeMine } from '@/components/app/Settings';
import { Unlock } from '@/components/app/States';
import { t } from '@/i18n';
import { parseLevel, posterSrc } from '@/lib/levels';
import { getEntitlements } from '@/server/entitlements';
import { lessonCards } from '@/server/learning';
import { requireMe } from '@/server/session';

const c = t.app.levels;
type P = { params: Promise<{ level: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: `${parseLevel((await params).level) ?? ''}: уроки` }; }

export default async function LevelPage({ params }: P) {
  const level = parseLevel((await params).level);
  if (!level) notFound();
  const me = await requireMe(), ent = await getEntitlements(me.id), list = await lessonCards(me.id, ent, level), left = ent.slots ? ent.slots.total - ent.slots.used : 0;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-14">
      <div className="mx-auto w-full max-w-[14rem] sm:max-w-xs lg:sticky lg:top-24 lg:max-w-none">
        <ViewTransition name={`poster-${level}`} share="poster" default="none"><Image src={posterSrc(level)} alt="" width={900} height={1260} sizes="22rem" className="block h-auto w-full" priority /></ViewTransition>
      </div>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-4"><h1 className="h1">{level}</h1>{level === me.profile.level ? <p className="font-650">{c.isMine}</p> : <MakeMine level={level} />}</div>
        <p className="mt-4 max-w-[56ch] text-xl">{t.landing.levels[level].text}</p>
        {ent.slots && list.length > 0 && (
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 bg-white px-5 py-4">
            <span className="flex" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={`h-9 w-6 border-r border-dashed border-black last:border-0 ${n <= left ? 'bg-gelb' : 'bg-transparent opacity-30'}`} />)}</span>
            <p className="font-700">{c.slots(left)}</p><p className="basis-full text-grau-700 sm:basis-auto">{left ? c.slotsText : c.slotsOut}</p>
          </div>
        )}
        {list.length === 0 ? <div className="sheet mt-8"><h2 className="h2">{c.soon}</h2><p className="mt-3 max-w-[56ch] text-lg">{c.soonText}</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/tutor" className="btn">{t.app.dashboard.tutor}</Link><Link href="/practice" className="btn btn-paper">{t.app.nav.practice}</Link></div></div> : (
          <ol className="mt-6 grid gap-2">
            {list.map((l) => (
              <li key={l.id} className="grid items-center gap-x-6 gap-y-4 bg-white p-5 sm:grid-cols-[1fr_auto] sm:px-7">
                <div><h2 lang="de" className="disp text-3xl leading-[0.95]" style={{ fontStretch: '80%' }}>{l.titleDe}</h2><p className="mt-1.5 text-lg">{l.titleRu}</p>
                  {(l.done || l.best !== null) && <p className="num mt-1 font-650 text-das">{l.done ? `${c.finished}, ${c.quiz(l.best ?? 0)}` : c.quiz(l.best ?? 0)}</p>}</div>
                {l.open ? <Link href={`/lessons/${l.id}`} className={`btn ${l.done ? 'btn-paper' : ''}`} transitionTypes={['turn']}>{l.done ? 'Повторить' : l.seen ? 'Продолжить' : 'Открыть'}</Link> : <Unlock id={l.id} title={l.titleDe} left={left} />}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
