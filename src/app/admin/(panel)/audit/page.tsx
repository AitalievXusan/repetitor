import type { Metadata } from 'next';
import { desc, eq } from 'drizzle-orm';
import { dt, Table } from '@/components/admin/ui';
import { db, schema as s } from '@/db';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: 'Журнал' };
const NAME: Record<string, string> = { grant: 'Подарил Pro', revoke: 'Забрал подаренный Pro', reset_minutes: 'Вернул 10 минут', reset_lessons: 'Обнулил бесплатные уроки', block: 'Заблокировал', unblock: 'Разблокировал', make_admin: 'Сделал админом', remove_admin: 'Забрал права админа', claim_admin: 'Стал владельцем', claim_failed: 'Ошибся кодом владельца', edit_lesson: 'Изменил урок', publish_lesson: 'Опубликовал урок', hide_lesson: 'Снял урок с публикации', edit_exercise: 'Изменил задание', set_ai_budget: 'Изменил бюджет AI' };
export default async function Audit() {
  await requireAdmin();
  const rows = await db.select({ a: s.auditLog, name: s.user.name }).from(s.auditLog).leftJoin(s.user, eq(s.user.id, s.auditLog.actorId)).orderBy(desc(s.auditLog.id)).limit(200), ids = new Map((await db.select({ id: s.user.id, name: s.user.name }).from(s.user)).map((u) => [u.id, u.name]));
  return <><h1 className="h1">Журнал</h1><section className="sheet"><Table head={['Когда', 'Кто', 'Что сделал', 'С кем или чем', 'Подробности']} rows={rows.map(({ a, name }) => [<span key="t" className="num whitespace-nowrap">{dt(a.createdAt)}</span>, name ?? 'удалён', NAME[a.action] ?? a.action, ids.get(a.target) ?? a.target, Object.entries(a.details as object).map(([k, v]) => `${{ days: 'дней', reason: 'причина', budget: 'бюджет' }[k] ?? k}: ${v}`).join(', ')])} /></section></>;
}
