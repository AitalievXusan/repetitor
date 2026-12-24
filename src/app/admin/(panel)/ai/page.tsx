import type { Metadata } from 'next';
import Link from 'next/link';
import { sql } from 'drizzle-orm';
import { BudgetForm } from '@/components/admin/Forms';
import { Fact, Table, usd } from '@/components/admin/ui';
import { db } from '@/db';
import { dailyBudget, spentToday } from '@/server/ai/client';
import { aiRoute, geminiModel } from '@/server/env';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: 'AI' };
const NAME: Record<string, string> = { chat: 'Чат', explain: 'Объяснение ошибки', translate: 'Проверка перевода', schreiben: 'Schreiben', sprechen: 'Sprechen', voice: 'Разговор голосом' };
export default async function Ai() {
  await requireAdmin();
  const [budget, spent, { rows: feat }, { rows: top }, { rows: [m] }] = await Promise.all([dailyBudget(), spentToday(),
    db.execute<{ feature: string; n: number; cost: number; tin: number; tout: number }>(sql`SELECT feature, count(*)::int AS n, sum(cost_usd)::float AS cost, sum(input_tokens)::int AS tin, sum(output_tokens)::int AS tout FROM ai_usage WHERE created_at > now() - interval '30 days' GROUP BY feature ORDER BY cost DESC`),
    db.execute<{ id: string; name: string; n: number; cost: number }>(sql`SELECT u.id, u.name, count(*)::int AS n, sum(a.cost_usd)::float AS cost FROM ai_usage a JOIN "user" u ON u.id = a.user_id WHERE a.created_at > now() - interval '30 days' GROUP BY u.id ORDER BY cost DESC LIMIT 10`),
    db.execute<{ cost: number }>(sql`SELECT coalesce(sum(cost_usd), 0)::float AS cost FROM ai_usage WHERE created_at > now() - interval '30 days'`)]);
  const route = aiRoute();
  return (
    <>
      <h1 className="h1">AI</h1>
      <dl className="sheet grid gap-8 sm:grid-cols-3"><Fact label="Сегодня" value={usd(spent)} note={budget ? `${Math.round((spent / budget) * 100)}% дневного бюджета` : 'Бюджет 0: AI выключен'} /><Fact label="За 30 дней" value={usd(m.cost)} /><Fact label="Модель" value={<span className="text-2xl">{geminiModel()}</span>} note={route === 'gemini' ? 'Свой ключ Gemini' : route === 'gateway' ? 'Через Vercel AI Gateway' : 'Не подключена'} /></dl>
      <section className="sheet"><h2 className="h2 mb-3">Предохранитель</h2><p className="mb-6 max-w-[64ch]">Когда траты за сутки доходят до бюджета, чат и проверки отвечают «запас закончился», а уроки и квизы работают дальше. Сутки считаются по UTC. Ноль выключает AI.</p><BudgetForm value={budget} /></section>
      <div className="grid items-start gap-5 [&>*]:min-w-0 lg:grid-cols-2"><section className="sheet"><h2 className="h2 mb-4">На что ушло</h2><Table head={['Функция', 'Запросов', 'Токены', 'Сумма']} rows={feat.map((f) => [NAME[f.feature] ?? f.feature, f.n, `${(f.tin + f.tout).toLocaleString('ru-RU')}`, usd(f.cost)])} /></section><section className="sheet"><h2 className="h2 mb-4">Кто тратит больше</h2><Table head={['Ученик', 'Запросов', 'Сумма']} rows={top.map((u) => [<Link key="a" href={`/admin/users/${u.id}`} className="link font-650">{u.name}</Link>, u.n, usd(u.cost)])} /></section></div>
      <p className="max-w-[70ch] text-grau-700">Суммы посчитаны по цене модели: $0.30 за миллион входных токенов и $2.50 за миллион выходных. Точный счёт смотрите у Google или Vercel.</p>
    </>
  );
}
