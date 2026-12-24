import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { ExerciseForm, LessonForm, PublishButton } from '@/components/admin/Forms';
import { db, schema as s } from '@/db';
import { topicLabel } from '@/lib/topics';
import { requireAdmin } from '@/server/session';
const TYPE: Record<string, string> = { single_choice: 'выбор', gap_fill: 'пропуск', word_order: 'порядок слов', match: 'пары', article: 'артикль', translate: 'перевод' }, USE = { practice: 'Задания', quiz: 'Квиз', skill: 'Hören и Lesen' } as const;
export default async function EditLesson({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params, [l] = await db.select().from(s.lessons).where(eq(s.lessons.id, id));
  if (!l) notFound();
  const ex = await db.select().from(s.exercises).where(eq(s.exercises.lessonId, id)).orderBy(asc(s.exercises.position));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5"><div><Link href="/admin/lessons" className="link">Все уроки</Link><h1 className="h1 mt-3" lang="de">{l.titleDe}</h1></div><div className="flex items-center gap-3"><Link href={`/lessons/${id}`} className="btn btn-paper btn-sm">Открыть как ученик</Link><PublishButton id={id} status={l.status} /></div></div>
      <section className="sheet"><h2 className="h2 mb-6">Текст урока</h2><LessonForm key={l.updatedAt.getTime()} id={id} titleDe={l.titleDe} titleRu={l.titleRu} goals={l.goals} theoryMd={l.theoryMd} /><p className="mt-5 max-w-[64ch] text-grau-700">После правки здесь урок больше не обновляется из файлов при новой сборке: ваша версия главнее.</p></section>
      {(Object.keys(USE) as (keyof typeof USE)[]).map((u) => { const list = ex.filter((e) => e.usage === u); return list.length > 0 && <section key={u} className="sheet"><h2 className="h2 mb-4">{USE[u]}</h2>{list.map((e) => <ExerciseForm key={e.id} id={e.id} type={e.type} prompt={e.prompt} answer={e.answer} explanationRu={e.explanationRu} label={`${TYPE[e.type]}, ${topicLabel(e.topic)}`} />)}</section>; })}
    </>
  );
}
