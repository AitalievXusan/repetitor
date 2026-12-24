import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, desc, eq } from 'drizzle-orm';
import { FeedbackView, SkillTask } from '@/components/app/SkillTask';
import { Locked } from '@/components/app/States';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { t } from '@/i18n';
import { SKILLS, type Skill } from '@/lib/content-types';
import type { Feedback } from '@/lib/feedback';
import { LEVELS, parseLevel, type Level } from '@/lib/levels';
import { getEntitlements } from '@/server/entitlements';
import { requireMe } from '@/server/session';

const c = t.app.skills;
type P = { params: Promise<{ skill: string }>; searchParams: Promise<{ level?: string; task?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const k = (await params).skill as Skill; return { title: t.landing.skills.items[k]?.de }; }

export default async function SkillPage({ params, searchParams }: P) {
  const skill = (await params).skill as Skill, q = await searchParams;
  if (!SKILLS.includes(skill)) notFound();
  const me = await requireMe(), ent = await getEntitlements(me.id), own: Level = me.profile.level === 'C2' ? 'C1' : me.profile.level, level = parseLevel(q.level) ?? own;
  const list = await db.select({ id: s.skillBlocks.id, content: s.skillBlocks.content, level: s.lessons.level }).from(s.skillBlocks).innerJoin(s.lessons, eq(s.lessons.id, s.skillBlocks.lessonId)).where(and(eq(s.skillBlocks.skill, skill), eq(s.lessons.status, 'published'), eq(s.lessons.level, level))).orderBy(asc(s.lessons.position));
  const task = list.find((b) => b.id === q.task), sample = list[0], text = sample?.content.text?.split('\n').slice(0, 4).join('\n').slice(0, 320);
  const past = ent.skills || skill === 'schreiben' || skill === 'sprechen' ? await db.select().from(s.submissions).where(and(eq(s.submissions.userId, me.id), eq(s.submissions.skill, skill))).orderBy(desc(s.submissions.createdAt)).limit(10) : [];
  return (
    <PageTurn>
      <Link href="/skills" className="link font-650" transitionTypes={['turn-back']}>{c.title}</Link>
      <h1 lang="de" className="h1 mt-3">{t.landing.skills.items[skill].de}</h1>
      <p className="mb-8 mt-4 max-w-[56ch] text-xl">{c.intro[skill]}</p>
      <nav aria-label={c.allLevels} className="mb-5 flex flex-wrap">{LEVELS.slice(0, 6).map((l) => <Link key={l} href={`/skills/${skill}?level=${l.toLowerCase()}`} scroll={false} aria-current={l === level ? 'page' : undefined} className={`px-4 py-2.5 text-lg font-750 ${l === level ? 'bg-black text-white' : 'bg-grau-100 hover:bg-gelb'}`}>{l}</Link>)}</nav>
      {!ent.skills ? (
        <Locked><p className="mb-3 text-grau-500">{c.example}</p>{sample ? <><h2 className="h2" lang="de">{sample.content.title}</h2>{sample.content.task ? <p className="mt-4 max-w-[56ch] whitespace-pre-line text-lg">{sample.content.task}</p> : skill === 'hoeren' ? <p className="mt-4 text-lg">{t.landing.skills.items.hoeren.text}</p> : <p lang="de" className="mt-4 max-w-[56ch] whitespace-pre-line text-lg [mask-image:linear-gradient(#000_40%,transparent)]">{text}</p>}</> : <p>{c.nothing}</p>}</Locked>
      ) : task ? <div className="sheet"><SkillTask key={task.id} blockId={task.id} footer={<Link href={`/skills/${skill}?level=${level.toLowerCase()}`} className="link mt-10 inline-block font-650">{t.app.back}</Link>} /></div> : list.length === 0 ? <p className="sheet text-lg">{c.nothing}</p> : (
        <ul className="grid gap-2">{list.map((b) => <li key={b.id}><Link href={`/skills/${skill}?level=${level.toLowerCase()}&task=${b.id}`} className="flex items-baseline justify-between gap-6 bg-white px-6 py-5 transition-colors hover:bg-gelb"><span lang="de" className="disp text-2xl" style={{ fontStretch: '84%' }}>{b.content.title}</span></Link></li>)}</ul>
      )}
      {past.length > 0 && <section className="mt-14"><h2 className="h2">{c.past}</h2><div className="mt-5 grid gap-2">{past.map((p) => <details key={p.id} className="bg-white px-6 py-4"><summary className="flex items-baseline justify-between gap-4 text-lg font-700"><span className="truncate" lang="de">{p.text.slice(0, 80)}</span><span className="num disp shrink-0 text-2xl">{p.score}</span></summary><div className="pt-6"><FeedbackView fb={p.feedback as Feedback} /></div></details>)}</div></section>}
    </PageTurn>
  );
}
