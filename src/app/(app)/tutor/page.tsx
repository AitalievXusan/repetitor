import type { Metadata } from 'next';
import Link from 'next/link';
import { desc, eq, sql } from 'drizzle-orm';
import { Tutor } from '@/components/app/Tutor';
import { Learning } from '@/components/app/Usage';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { t } from '@/i18n';
import { threadMessages } from '@/server/ai/tutor';
import { getEntitlements } from '@/server/entitlements';
import { requireMe } from '@/server/session';

const c = t.app.tutor;
export const metadata: Metadata = { title: c.title };
export default async function TutorPage({ searchParams }: { searchParams: Promise<{ thread?: string; lesson?: string; new?: string }> }) {
  const me = await requireMe(), ent = await getEntitlements(me.id), q = await searchParams;
  const threads = await db.select({ id: s.chatThreads.id, first: sql<string | null>`(select content from chat_messages m where m.thread_id = chat_threads.id order by m.id limit 1)` }).from(s.chatThreads).where(eq(s.chatThreads.userId, me.id)).orderBy(desc(s.chatThreads.createdAt)).limit(12);
  const cur = q.new || q.lesson ? undefined : threads.find((x) => x.id === q.thread), list = cur ? await threadMessages(cur.id, 60) : [];
  const past = threads.filter((x) => x.first && x.id !== cur?.id);
  return (
    <PageTurn>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h1 className="h1">{c.title}</h1>{cur && <Link href="/tutor" className="btn btn-paper">{c.fresh}</Link>}</div>
      <Learning><Tutor key={cur?.id ?? `new-${q.lesson ?? ''}`} initial={list.map((m) => ({ role: m.role as 'user' | 'model', content: m.content }))} thread={cur?.id} lesson={q.lesson} voice={ent.voice} /></Learning>
      {past.length > 0 && <section className="mt-12"><h2 className="h2">{c.history}</h2><ul className="mt-4 grid gap-1">{past.map((x) => <li key={x.id}><Link href={`/tutor?thread=${x.id}`} className="block truncate bg-white px-5 py-3 font-600 transition-colors hover:bg-gelb">{x.first}</Link></li>)}</ul></section>}
    </PageTurn>
  );
}
