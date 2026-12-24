import type { Metadata } from 'next';
import Link from 'next/link';
import { sql } from 'drizzle-orm';
import { dt, Table, Tag } from '@/components/admin/ui';
import { db } from '@/db';
import { dodoEnv } from '@/server/env';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: 'Ученики' };
const SIZE = 40;
export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; only?: string }> }) {
  await requireAdmin();
  const p = await searchParams, q = (p.q ?? '').trim().slice(0, 80), page = Math.max(1, Number(p.page) || 1), like = `%${q.replace(/[%_\\]/g, '\\$&')}%`, only = p.only === 'pro' || p.only === 'blocked' ? p.only : '';
  const { rows } = await db.execute<{ id: string; name: string; email: string; level: string; role: string; blocked: boolean; pro: boolean; created_at: string; seen: string | null; minutes: number; done: number; total: number }>(sql`
    WITH x AS (SELECT u.id, u.name, u.email, u.created_at, p.level, p.role, p.blocked_at IS NOT NULL AS blocked,
      EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = u.id AND s.environment = ${dodoEnv()} AND s.access_revoked_at IS NULL AND (s.status IN ('active','past_due') OR (s.status = 'cancelled' AND s.current_period_end > now()))) OR EXISTS (SELECT 1 FROM pro_grants g WHERE g.user_id = u.id AND g.revoked_at IS NULL AND g.until > now()) AS pro,
      (SELECT max(last_tick_at) FROM daily_usage d WHERE d.user_id = u.id) AS seen, (SELECT coalesce(round(sum(seconds_used) / 60), 0)::int FROM daily_usage d WHERE d.user_id = u.id) AS minutes, (SELECT count(*)::int FROM lesson_progress l WHERE l.user_id = u.id AND l.completed_at IS NOT NULL) AS done
      FROM "user" u JOIN profiles p ON p.user_id = u.id WHERE ${q} = '' OR u.email ILIKE ${like} OR u.name ILIKE ${like})
    SELECT *, count(*) OVER ()::int AS total FROM x WHERE ${only} = '' OR (${only} = 'pro' AND pro) OR (${only} = 'blocked' AND blocked) ORDER BY created_at DESC LIMIT ${SIZE} OFFSET ${(page - 1) * SIZE}`);
  const total = rows[0]?.total ?? 0, href = (n: number) => `/admin/users?${new URLSearchParams({ ...(q && { q }), ...(only && { only }), page: String(n) })}`;
  return (
    <>
      <h1 className="h1">Ученики</h1>
      <section className="sheet">
        <form className="mb-6 flex flex-wrap gap-3" action="/admin/users"><input name="q" type="search" defaultValue={q} placeholder="Имя или email" aria-label="Имя или email" className="field max-w-sm" /><select name="only" defaultValue={only} aria-label="Кого показать" className="field w-auto"><option value="">Все</option><option value="pro">Только Pro</option><option value="blocked">Заблокированные</option></select><button className="btn">Найти</button></form>
        <Table empty="Никого не нашли" head={['Имя', 'Email', 'Уровень', 'Тариф', 'Уроков', 'Минут', 'Был', 'Пришёл']} rows={rows.map((u) => [<Link key="a" className="link font-650" href={`/admin/users/${u.id}`}>{u.name}</Link>, u.email, u.level, <span key="b" className="flex flex-wrap gap-1.5"><Tag tone={u.pro ? 'gelb' : 'grau'}>{u.pro ? 'Pro' : 'Free'}</Tag>{u.role === 'admin' && <Tag tone="black">Админ</Tag>}{u.blocked && <Tag tone="rot">Блок</Tag>}</span>, <span key="c" className="num">{u.done}</span>, <span key="d" className="num">{u.minutes}</span>, <span key="e" className="num whitespace-nowrap">{dt(u.seen)}</span>, <span key="f" className="num whitespace-nowrap">{dt(u.created_at)}</span>])} />
        {total > SIZE && <p className="mt-6 flex items-center gap-5">{page > 1 && <Link className="link" href={href(page - 1)}>Назад</Link>}<span className="num">Страница {page} из {Math.ceil(total / SIZE)}</span>{page * SIZE < total && <Link className="link" href={href(page + 1)}>Вперёд</Link>}</p>}
      </section>
    </>
  );
}
