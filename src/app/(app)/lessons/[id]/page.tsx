import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { LessonPlayer } from '@/components/app/Lesson';
import { Locked, Unlock } from '@/components/app/States';
import { Learning } from '@/components/app/Usage';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { t } from '@/i18n';
import { LEVEL_PAPER } from '@/lib/levels';
import { getEntitlements } from '@/server/entitlements';
import { canOpen } from '@/server/learning';
import { requireMe } from '@/server/session';

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> };
const find = async (id: string) => (await db.select({ id: s.lessons.id, level: s.lessons.level, titleDe: s.lessons.titleDe, titleRu: s.lessons.titleRu, goals: s.lessons.goals }).from(s.lessons).where(and(eq(s.lessons.id, id), eq(s.lessons.status, 'published'))))[0];
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: (await find((await params).id))?.titleDe ?? 'Урок' }; }

export default async function LessonPage({ params, searchParams }: P) {
  const me = await requireMe(), { id } = await params, l = await find(id);
  if (!l) notFound();
  const ent = await getEntitlements(me.id), open = await canOpen(me.id, ent, id), paper = LEVEL_PAPER[l.level], left = ent.slots ? ent.slots.total - ent.slots.used : 0;
  const [p] = await db.select({ steps: s.lessonProgress.stepsDone }).from(s.lessonProgress).where(and(eq(s.lessonProgress.userId, me.id), eq(s.lessonProgress.lessonId, id)));
  return (
    <PageTurn>
      <header className="mb-6 px-6 py-7 sm:px-10 sm:py-9" style={{ background: paper.bg, color: paper.fg }}>
        <Link href={`/levels/${l.level.toLowerCase()}`} transitionTypes={['turn-back']} className="font-700 underline underline-offset-4">{l.level}: {t.app.lesson.all.toLowerCase()}</Link>
        <h1 lang="de" className="h1 mt-4">{l.titleDe}</h1><p className="mt-3 text-xl font-600">{l.titleRu}</p>
      </header>
      {open ? <Learning><LessonPlayer id={id} stepsDone={p?.steps ?? []} skillsOpen={ent.skills} first={(await searchParams).step} /><p className="mt-6"><Link href={`/tutor?lesson=${id}`} className="link font-650" transitionTypes={['turn']}>{t.app.lesson.ask}</Link></p></Learning> : (
        <Locked title={left > 0 ? 'Урок закрыт' : undefined}><h2 className="text-xl font-800">{t.app.lesson.goals}</h2><ul className="mt-3 list-[square] pl-5 text-lg">{l.goals.map((g) => <li key={g}>{g}</li>)}</ul><div className="mt-8"><Unlock id={id} title={l.titleDe} left={left} className="btn" /></div></Locked>
      )}
    </PageTurn>
  );
}
