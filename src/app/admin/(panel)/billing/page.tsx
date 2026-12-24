import type { Metadata } from 'next';
import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { dt, Table, Tag } from '@/components/admin/ui';
import { db, schema as s } from '@/db';
import { dodoEnv, dodoReady, siteUrl } from '@/server/env';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: 'Оплата' };
export default async function Billing() {
  await requireAdmin();
  const [subs, events] = await Promise.all([db.select({ x: s.subscriptions, name: s.user.name }).from(s.subscriptions).innerJoin(s.user, eq(s.user.id, s.subscriptions.userId)).orderBy(desc(s.subscriptions.lastEventAt)).limit(50), db.select({ id: s.webhookEvents.webhookId, type: s.webhookEvents.type, at: s.webhookEvents.receivedAt, done: s.webhookEvents.processedAt, error: s.webhookEvents.error }).from(s.webhookEvents).orderBy(desc(s.webhookEvents.receivedAt)).limit(50)]);
  return (
    <>
      <h1 className="h1">Оплата</h1>
      <section className={`p-[clamp(1.25rem,3.2vw,2.5rem)] ${dodoEnv() === 'test_mode' ? 'bg-gelb' : 'bg-white'}`}><h2 className="h2">{dodoEnv() === 'test_mode' ? 'Демо-режим' : 'Настоящие платежи'}</h2><p className="mt-3 max-w-[64ch] text-lg">{dodoReady() ? 'Dodo Payments подключён.' : 'Dodo Payments ещё не подключён. Создайте в тестовом режиме продукт-подписку на $20 и добавьте ключи в переменные окружения Vercel.'} Адрес для webhook: <code className="break-all bg-white px-2 py-0.5 font-sans font-650">{siteUrl()}/api/webhooks/dodo</code></p></section>
      <section className="sheet"><h2 className="h2 mb-4">Подписки</h2><Table head={['Ученик', 'Статус', 'До', 'Отмена', 'Обновлено']} rows={subs.map(({ x, name }) => [<Link key="a" href={`/admin/users/${x.userId}`} className="link font-650">{name}</Link>, <Tag key="b" tone={x.status === 'active' ? 'gruen' : x.status === 'on_hold' || x.status === 'failed' ? 'rot' : 'grau'}>{x.status}</Tag>, dt(x.currentPeriodEnd), x.accessRevokedAt ? 'возврат денег' : x.cancelAtPeriodEnd ? 'в конце периода' : '', dt(x.lastEventAt)])} /></section>
      <section className="sheet"><h2 className="h2 mb-4">События Dodo</h2><Table head={['Событие', 'Пришло', 'Итог']} rows={events.map((e) => [e.type, dt(e.at), e.done ? (e.error === 'ignored' || !e.error ? 'Обработано' : `Пропущено: ${{ unknown_customer: 'чужой клиент', other_product: 'другой продукт', partial_refund: 'частичный возврат' }[e.error] ?? e.error}`) : <Tag key="t" tone="rot">Ошибка, Dodo повторит</Tag>])} /></section>
    </>
  );
}
