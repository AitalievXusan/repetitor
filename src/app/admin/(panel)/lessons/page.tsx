import type { Metadata } from 'next';
import Link from 'next/link';
import { sql } from 'drizzle-orm';
import { PublishButton } from '@/components/admin/Forms';
import { dt, Table, Tag } from '@/components/admin/ui';
import { db } from '@/db';
import { LEVEL_PAPER, LEVELS, type Level } from '@/lib/levels';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: 'Уроки' };
export default async function Lessons() {
  await requireAdmin();
  const { rows } = await db.execute<{ id: string; level: Level; title_de: string; title_ru: string; status: string; edited_at: string | null; ex: number; started: number; done: number; rate: number | null }>(sql`SELECT l.id, l.level, l.title_de, l.title_ru, l.status, l.edited_at,
    (SELECT count(*)::int FROM exercises e WHERE e.lesson_id = l.id) AS ex, (SELECT count(*)::int FROM lesson_progress p WHERE p.lesson_id = l.id) AS started, (SELECT count(*)::int FROM lesson_progress p WHERE p.lesson_id = l.id AND p.completed_at IS NOT NULL) AS done,
    (SELECT round(100 * avg(a.is_correct::int))::int FROM exercise_attempts a JOIN exercises e ON e.id = a.exercise_id WHERE e.lesson_id = l.id) AS rate FROM lessons l ORDER BY l.level, l.position`);
  return (
    <>
      <h1 className="h1">Уроки</h1>
      {LEVELS.map((lv) => { const list = rows.filter((r) => r.level === lv); return (
        <section key={lv} className="sheet"><h2 className="mb-4 flex items-center gap-4"><span className="disp px-3 py-1.5 text-3xl leading-none" style={{ background: LEVEL_PAPER[lv].bg, color: LEVEL_PAPER[lv].fg, boxShadow: lv === 'C1' ? 'inset 0 0 0 2px #000' : undefined }}>{lv}</span></h2>
          <Table empty="Уроков пока нет. Файлы уроков лежат в папке content" head={['Урок', 'Заданий', 'Начали', 'Прошли', 'Верных ответов', 'Правка', '']} rows={list.map((l) => [<Link key="a" href={`/admin/lessons/${l.id}`} className="block"><b lang="de" className="link font-700">{l.title_de}</b><span className="block text-grau-700">{l.title_ru}</span></Link>, l.ex, l.started, l.done, l.rate === null ? '' : `${l.rate}%`, l.edited_at ? dt(l.edited_at) : '', <span key="s" className="flex items-center gap-3">{l.status === 'draft' && <Tag>Черновик</Tag>}<PublishButton id={l.id} status={l.status} /></span>])} />
        </section>); })}
    </>
  );
}
