import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ViewTransition } from 'react';
import { PageTurn } from '@/components/PageTurn';
import { t } from '@/i18n';
import { LEVELS, posterSrc } from '@/lib/levels';
import { getEntitlements } from '@/server/entitlements';
import { lessonCards } from '@/server/learning';
import { requireMe } from '@/server/session';

const c = t.app.levels;
export const metadata: Metadata = { title: t.app.nav.levels };

export default async function Levels() {
  const me = await requireMe(), all = await lessonCards(me.id, await getEntitlements(me.id));
  return (
    <PageTurn>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4"><h1 className="h1">{c.title}</h1><p className="max-w-[42ch] text-lg">{c.text}</p></div>
      <ul className="-mx-4 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-6 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-x-5 sm:gap-y-10 sm:overflow-visible sm:px-0">
        {LEVELS.map((l) => {
          const list = all.filter((x) => x.level === l), done = list.filter((x) => x.done).length, mine = l === me.profile.level;
          return (
            <li key={l} className="relative w-[72vw] shrink-0 snap-center sm:w-auto">
              <Link href={`/levels/${l.toLowerCase()}`} transitionTypes={['poster']} className="block">
                <ViewTransition name={`poster-${l}`} share="poster" default="none"><Image src={posterSrc(l)} alt="" width={900} height={1260} sizes="(min-width: 640px) 25vw, 72vw" className="poster-in block h-auto w-full" priority={l < 'B'} /></ViewTransition>
                <p className="mt-3 flex items-baseline justify-between gap-3 text-lg font-700"><span>{mine ? <span className="bg-black px-2 py-0.5 text-white">{c.yours}</span> : l}{mine && <span className="sr-only"> {l}</span>}</span><span className="num">{list.length ? c.done(done, list.length) : c.soon}</span></p>
                <p className="mt-1 text-[1rem] leading-snug">{t.landing.levels[l].title}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </PageTurn>
  );
}
