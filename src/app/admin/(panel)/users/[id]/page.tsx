import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count as cnt, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { UserActions } from '@/components/admin/Forms';
import { dt, Fact, Table, Tag, usd } from '@/components/admin/ui';
import { db, schema as s } from '@/db';
import { topicLabel } from '@/lib/topics';
import { getEntitlements } from '@/server/entitlements';
import { weakTopics } from '@/server/learning';
import { requireAdmin } from '@/server/session';
/** Переписка и работы ученика здесь намеренно не показываются: только цифры. */
export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin(), { id } = await params, [u] = await db.select({ u: s.user, p: s.profiles }).from(s.user).innerJoin(s.profiles, eq(s.profiles.userId, s.user.id)).where(eq(s.user.id, id));
  if (!u) notFound();
  const [ent, weak, subs, [ai], [time], [done], grants, lessons] = await Promise.all([
    getEntitlements(id), weakTopics(id), db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, id)).orderBy(desc(s.subscriptions.lastEventAt)),
    db.select({ n: cnt(), cost: sql<number>`coalesce(sum(${s.aiUsage.costUsd}), 0)::float` }).from(s.aiUsage).where(eq(s.aiUsage.userId, id)), db.select({ m: sql<number>`coalesce(round(sum(${s.dailyUsage.secondsUsed}) / 60), 0)::int`, d: cnt() }).from(s.dailyUsage).where(eq(s.dailyUsage.userId, id)),
    db.select({ n: cnt() }).from(s.lessonProgress).where(and(eq(s.lessonProgress.userId, id), sql`${s.lessonProgress.completedAt} is not null`)), db.select().from(s.proGrants).where(and(eq(s.proGrants.userId, id), isNull(s.proGrants.revokedAt), gt(s.proGrants.until, new Date()))),
    db.select({ title: s.lessons.titleDe, level: s.lessons.level, best: s.lessonProgress.bestQuiz, at: s.lessonProgress.updatedAt, done: s.lessonProgress.completedAt }).from(s.lessonProgress).innerJoin(s.lessons, eq(s.lessons.id, s.lessonProgress.lessonId)).where(eq(s.lessonProgress.userId, id)).orderBy(desc(s.lessonProgress.updatedAt)).limit(12),
  ]);
  return (
    <>
      <div><Link href="/admin/users" className="link">Все ученики</Link><h1 className="h1 mt-3 break-words">{u.u.name}</h1><p className="mt-3 flex flex-wrap items-center gap-2 text-lg">{u.u.email}<Tag tone={ent.plan === 'pro' ? 'gelb' : 'grau'}>{ent.plan === 'pro' ? `Pro до ${dt(ent.until)}` : 'Free'}</Tag>{u.p.role === 'admin' && <Tag tone="black">Админ</Tag>}{u.p.blockedAt && <Tag tone="rot">Заблокирован</Tag>}</p></div>
      <dl className="sheet grid gap-8 sm:grid-cols-2 lg:grid-cols-4"><Fact label="Уровень" value={u.p.level} note={u.p.goal ?? 'Цель не указана'} /><Fact label="Пройдено уроков" value={done.n} note={ent.slots ? `Бесплатных открыто ${ent.slots.used} из 5` : undefined} /><Fact label="Минут" value={time.m} note={`Дней с занятиями: ${time.d}. Сегодня ${Math.round(ent.seconds.used / 60)}`} /><Fact label="AI" value={usd(ai.cost)} note={`Запросов: ${ai.n}`} /></dl>
      <section className="sheet"><h2 className="h2 mb-6">Что сделать</h2><UserActions id={id} name={u.u.name} admin={u.p.role === 'admin'} blocked={!!u.p.blockedAt} granted={grants.length > 0} self={me.id === id} /></section>
      <div className="grid items-start gap-5 [&>*]:min-w-0 lg:grid-cols-2">
        <section className="sheet"><h2 className="h2 mb-4">Уроки</h2><Table head={['Урок', 'Квиз', 'Когда']} rows={lessons.map((l) => [`${l.level} ${l.title}`, l.best === null ? '' : <span key="b" className={l.done ? 'font-700 text-das' : ''}>{l.best}%</span>, dt(l.at)])} /></section>
        <div className="grid gap-5"><section className="sheet"><h2 className="h2 mb-4">Слабые темы</h2><Table head={['Тема', 'Ошибок', 'Всего']} rows={weak.map((w) => [topicLabel(w.topic), w.wrong, Number(w.total)])} /></section><section className="sheet"><h2 className="h2 mb-4">Подписки Dodo</h2><Table head={['Статус', 'До', 'Режим']} rows={subs.map((x) => [x.status, dt(x.currentPeriodEnd), x.environment === 'test_mode' ? 'демо' : 'настоящий'])} /></section></div>
      </div>
    </>
  );
}
