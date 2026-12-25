import type { Metadata } from 'next';
import Link from 'next/link';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Unlock } from '@/components/app/States';
import { FitLines } from '@/components/FitLines';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { count, t } from '@/i18n';
import { LEVEL_PAPER, LEVELS } from '@/lib/levels';
import { topicLabel } from '@/lib/topics';
import { getEntitlements } from '@/server/entitlements';
import { lessonCards, weakTopics } from '@/server/learning';
import { requireMe } from '@/server/session';

const c = t.app.dashboard;
export const metadata: Metadata = { title: c.title };

export default async function Dashboard() {
  const me = await requireMe(), ent = await getEntitlements(me.id), level = me.profile.level;
  const [all, weak, [daily]] = await Promise.all([
    lessonCards(me.id, ent), weakTopics(me.id),
    db.select({ score: s.quizRuns.score, done: s.quizRuns.finishedAt }).from(s.quizRuns).where(and(eq(s.quizRuns.userId, me.id), eq(s.quizRuns.kind, 'daily'), sql`${s.quizRuns.day} = (now() at time zone ${me.profile.timezone})::date`)).orderBy(desc(s.quizRuns.createdAt)).limit(1),
  ]);
  // Сначала незаконченный урок, потом следующий на своём уровне, потом на следующих.
  const started = all.filter((l) => l.open && l.seen && !l.done).sort((a, b) => +b.seen! - +a.seen!)[0];
  const rest = all.filter((l) => !l.done && LEVELS.indexOf(l.level) >= LEVELS.indexOf(level));
  const lesson = started ?? rest[0], left = ent.slots ? ent.slots.total - ent.slots.used : 0, paper = LEVEL_PAPER[lesson?.level ?? level];
  return (
    <PageTurn>
      <h1 className="sr-only">{c.title}</h1>
      <div className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
        <section className="relative flex min-h-[26rem] flex-col justify-between gap-10 p-6 sm:p-10 lg:min-h-[36rem]" style={{ background: paper.bg, color: paper.fg }}>
          {lesson ? (
            <>
              <div>
                <p className="mb-6 flex items-baseline justify-between text-lg font-700"><span>{started ? c.go : c.next}</span><span className="disp text-4xl">{lesson.level}</span></p>
                <FitLines as="h2" text={lesson.titleDe} lang="de" cap={26} />
              </div>
              <div className="flex flex-wrap items-end justify-between gap-6"><p className="max-w-[30ch] text-xl font-650">{lesson.titleRu}</p>
                {lesson.open ? <Link href={`/lessons/${lesson.id}`} className="btn btn-lg" transitionTypes={['turn']}>{started ? c.go : c.start}</Link> : <Unlock id={lesson.id} title={lesson.titleDe} left={left} className="btn btn-lg" label={c.start} />}</div>
            </>
          ) : level === 'C2' ? <><FitLines as="h2" text={c.c2} /><div><p className="max-w-[40ch] text-xl">{c.c2Text}</p><Link href="/tutor" className="btn btn-gelb btn-lg mt-6" transitionTypes={['turn']}>{c.c2Go}</Link></div></> : <><FitLines as="h2" text={c.doneAll} /><div><p className="max-w-[40ch] text-xl">{c.doneAllText}</p><Link href="/levels" className="btn btn-lg mt-6">{c.toLevel}</Link></div></>}
        </section>

        <div className="grid content-start gap-5">
          <section className="sheet">
            <h2 className="h2">{c.daily}</h2>
            <p className="mt-3 text-lg">{daily?.done ? t.app.quiz.doneText : c.dailyText}</p>
            <div className="mt-6 flex items-center justify-between gap-4">{daily?.done ? <p className="disp num text-5xl">{c.dailyDone(daily.score ?? 0)}</p> : <Link href="/practice?quiz=daily" className="btn" transitionTypes={['turn']}>{daily ? c.dailyResume : c.dailyGo}</Link>}</div>
          </section>
          <section className="sheet">
            <h2 className="h2">{c.weak}</h2>
            {weak.length === 0 ? <p className="mt-3">{c.weakEmpty}</p> : (
              <ul className="mt-4">{weak.map((w) => <li key={w.topic}><Link href={`/practice?topic=${w.topic}`} transitionTypes={['turn']} className="flex items-baseline justify-between gap-4 border-b-2 border-black py-2.5 transition-colors hover:bg-gelb"><span className="font-700">{topicLabel(w.topic)}</span><span className="num shrink-0 text-[0.95rem] text-grau-700">{c.weakOf(w.wrong, Number(w.total))}</span></Link></li>)}</ul>
            )}
          </section>
          <Link href="/tutor" transitionTypes={['turn']} className="group bg-black p-6 text-white transition-colors hover:bg-gelb hover:text-black sm:p-8"><span className="h2 block">{c.tutor}</span><span className="mt-2 block text-lg">{c.tutorText}</span></Link>
          {ent.slots && <p className="px-1 font-600">{c.slots(count(left, t.common.lessonForms))}</p>}
        </div>
      </div>
    </PageTurn>
  );
}
