import Link from 'next/link';
import { desc, eq, sql } from 'drizzle-orm';
import { Days, dt, Fact, Table, Tag, usd } from '@/components/admin/ui';
import { db, schema as s } from '@/db';
import { count, t } from '@/i18n';
import { dailyBudget, spentToday } from '@/server/ai/client';
import { aiRoute, dodoEnv, dodoReady, emailReady, geminiModel, googleReady } from '@/server/env';
import { requireAdmin } from '@/server/session';

export default async function Overview() {
  await requireAdmin();
  const [{ rows: [n] }, { rows: days }, fresh, budget, spent] = await Promise.all([
    db.execute<{ users: number; week: number; today: number; lessons: number; paid: number; granted: number; published: number; answers: number }>(sql`SELECT
      (SELECT count(*)::int FROM "user") AS users, (SELECT count(*)::int FROM "user" WHERE created_at > now() - interval '7 days') AS week,
      (SELECT count(DISTINCT user_id)::int FROM daily_usage WHERE last_tick_at > now() - interval '24 hours') AS today, (SELECT count(*)::int FROM lesson_progress WHERE completed_at IS NOT NULL) AS lessons,
      (SELECT count(DISTINCT user_id)::int FROM subscriptions WHERE environment = ${dodoEnv()} AND access_revoked_at IS NULL AND (status IN ('active','past_due') OR (status = 'cancelled' AND current_period_end > now()))) AS paid,
      (SELECT count(DISTINCT user_id)::int FROM pro_grants WHERE revoked_at IS NULL AND until > now()) AS granted, (SELECT count(*)::int FROM lessons WHERE status = 'published') AS published,
      (SELECT count(*)::int FROM exercise_attempts WHERE created_at > now() - interval '24 hours') AS answers`),
    db.execute<{ day: string; n: number }>(sql`SELECT to_char(d, 'YYYY-MM-DD') AS day, count(DISTINCT u.user_id)::int AS n FROM generate_series(current_date - 13, current_date, interval '1 day') d LEFT JOIN daily_usage u ON u.day = d::date GROUP BY d ORDER BY d`),
    db.select({ id: s.user.id, name: s.user.name, email: s.user.email, at: s.user.createdAt, level: s.profiles.level }).from(s.user).innerJoin(s.profiles, eq(s.profiles.userId, s.user.id)).orderBy(desc(s.user.createdAt)).limit(6), dailyBudget(), spentToday(),
  ]);
  const route = aiRoute();
  const links: [string, boolean, string][] = [
    ['Gemini', !!route, route === 'gemini' ? `Свой ключ, ${geminiModel()}` : route === 'gateway' ? 'Ключа нет, пробуем Vercel AI Gateway. Надёжнее добавить GEMINI_API_KEY' : 'Добавьте GEMINI_API_KEY'],
    ['Dodo Payments', dodoReady(), dodoReady() ? (dodoEnv() === 'test_mode' ? 'Демо-режим, деньги не списываются' : 'Настоящие платежи') : 'Добавьте DODO_PAYMENTS_API_KEY и DODO_PRO_PRODUCT_ID'],
    ['Webhook Dodo', !!process.env.DODO_PAYMENTS_WEBHOOK_KEY, process.env.DODO_PAYMENTS_WEBHOOK_KEY ? 'Подпись проверяется' : 'Добавьте DODO_PAYMENTS_WEBHOOK_KEY'],
    ['Почта', emailReady(), emailReady() ? 'Письма уходят через Resend' : 'Необязательно. Без RESEND_API_KEY нет сброса пароля и подтверждения email'],
    ['Вход через Google', googleReady(), googleReady() ? 'Включён' : 'Необязательно. Нужны GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET'],
  ];
  return (
    <>
      <h1 className="h1">Обзор</h1>
      <dl className="sheet grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Учеников" value={n.users} note={`За неделю ${n.week}`} /><Fact label="Занимались за сутки" value={n.today} note={`Ответов: ${n.answers}`} />
        <Fact label="Pro" value={n.paid + n.granted} note={`По подписке ${n.paid}, подарено ${n.granted}`} /><Fact label="AI сегодня" value={usd(spent)} note={`Бюджет ${usd(budget)}`} />
      </dl>
      <div className="grid items-start gap-5 [&>*]:min-w-0 lg:grid-cols-[1.4fr_1fr]">
        <section className="sheet"><h2 className="h2">Кто занимался, по дням</h2><p className="mb-6 mt-2 text-grau-700">Последние две недели. Уроков пройдено за всё время: {n.lessons}</p><Days data={days} unit={(x) => count(x, ['ученик', 'ученика', 'учеников'])} /></section>
        <section className="sheet"><h2 className="h2">Подключения</h2><ul className="mt-5 grid gap-4">{links.map(([name, ok, text]) => <li key={name}><p className="flex items-center justify-between gap-3 font-750">{name}<Tag tone={ok ? 'gruen' : 'grau'}>{ok ? 'Есть' : 'Нет'}</Tag></p><p className="mt-0.5 text-[0.9875rem] text-grau-700">{text}</p></li>)}</ul></section>
      </div>
      <section className="sheet"><h2 className="h2 mb-4">Новые ученики</h2><Table head={['Имя', 'Email', 'Уровень', 'Пришёл']} rows={fresh.map((u) => [<Link key="a" className="link font-650" href={`/admin/users/${u.id}`}>{u.name}</Link>, u.email, u.level, dt(u.at)])} /><p className="mt-5 text-grau-700">Опубликовано {count(n.published, t.common.lessonForms)}.</p></section>
    </>
  );
}
