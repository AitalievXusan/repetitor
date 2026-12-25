import type { Metadata } from 'next';
import Link from 'next/link';
import { count as cnt, desc, eq, sql } from 'drizzle-orm';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { t } from '@/i18n';
import { LEVEL_PAPER, LEVELS } from '@/lib/levels';
import { topicLabel } from '@/lib/topics';
import { getEntitlements } from '@/server/entitlements';
import { lessonCards } from '@/server/learning';
import { requireMe } from '@/server/session';

const c = t.app.progress;
export const metadata: Metadata = { title: c.title };
export default async function Progress() {
  const me = await requireMe();
  const [all, topics, works, [days], [ans]] = await Promise.all([
    lessonCards(me.id, await getEntitlements(me.id)), db.select().from(s.mistakes).where(eq(s.mistakes.userId, me.id)).orderBy(desc(sql`${s.mistakes.wrong} + ${s.mistakes.correct}`)),
    db.select().from(s.submissions).where(eq(s.submissions.userId, me.id)).orderBy(desc(s.submissions.createdAt)).limit(8), db.select({ n: cnt() }).from(s.dailyUsage).where(eq(s.dailyUsage.userId, me.id)),
    db.select({ total: cnt(), ok: sql<number>`count(*) filter (where ${s.exerciseAttempts.isCorrect})::int` }).from(s.exerciseAttempts).where(eq(s.exerciseAttempts.userId, me.id)),
  ]);
  const { ok, total } = ans, done = all.filter((l) => l.done).length;
  return (
    <PageTurn>
      <h1 className="h1 mb-8">{c.title}</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="sheet">
          <h2 className="h2">{c.lessons}</h2>
          <ul className="mt-6 grid gap-3">{LEVELS.map((l) => { const list = all.filter((x) => x.level === l), d = list.filter((x) => x.done).length, p = LEVEL_PAPER[l]; return (
            <li key={l}><Link href={`/levels/${l.toLowerCase()}`} transitionTypes={['turn']} className="grid grid-cols-[3.4rem_1fr_auto] items-center gap-4"><span className="disp text-3xl">{l}</span><span className="flex h-10 gap-1">{list.length ? list.map((x) => <span key={x.id} title={x.titleDe} className="flex-1 border-2 border-black" style={{ background: x.done ? p.bg : x.seen ? `linear-gradient(90deg, ${p.bg} 50%, transparent 50%)` : undefined }} />) : <span className="self-center text-grau-500">{t.app.levels.soon}</span>}</span><span className="num w-14 text-right font-700">{list.length ? t.app.levels.done(d, list.length) : ''}</span></Link></li>); })}</ul>
          <dl className="mt-10 flex flex-wrap gap-x-12 gap-y-5">{([[c.done, done], [c.days, days.n], [c.answers, total], ...(total ? [[c.accuracy, `${Math.round((ok / total) * 100)}%`] as const] : [])] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="disp num text-4xl">{v}</dd></div>)}</dl>
        </section>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
          <section className="sheet"><h2 className="h2">{c.topics}</h2>{topics.length === 0 ? <p className="mt-3">{c.empty}</p> : <ul className="mt-5 grid gap-4">{topics.slice(0, 14).map((x) => { const n = x.wrong + x.correct; return <li key={x.topic}><Link href={`/practice?topic=${x.topic}`} className="block hover:bg-gelb"><span className="flex justify-between gap-3"><b className="font-700">{topicLabel(x.topic)}</b><span className="num text-[0.95rem] text-grau-700">{c.right(x.correct, n)}</span></span><span className="mt-1.5 flex h-3 bg-rot"><span className="bg-gruen" style={{ width: `${(x.correct / n) * 100}%` }} /></span></Link></li>; })}</ul>}</section>
          <section className="sheet"><h2 className="h2">{c.works}</h2>{works.length === 0 ? <p className="mt-3">{c.worksEmpty}</p> : <ul className="mt-4">{works.map((w) => <li key={w.id}><Link href={`/skills/${w.skill}`} className="flex items-baseline justify-between gap-4 border-b-2 border-black py-2.5 hover:bg-gelb"><span className="truncate" lang="de">{w.text.slice(0, 60)}</span><b className="num disp shrink-0 text-xl">{w.score}</b></Link></li>)}</ul>}</section>
        </div>
      </div>
    </PageTurn>
  );
}
