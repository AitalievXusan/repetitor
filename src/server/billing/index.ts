import 'server-only';
import DodoPayments from 'dodopayments';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { getEntitlements } from '../entitlements';
import { dodoEnv, dodoReady, siteUrl } from '../env';
import { ApiError } from '../http';
import type { Me } from '../session';

export function dodo() {
  if (!process.env.DODO_PAYMENTS_API_KEY) throw new ApiError('billing_not_configured');
  return new DodoPayments({ bearerToken: process.env.DODO_PAYMENTS_API_KEY, webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY, ...(process.env.DODO_MOCK_URL ? { baseURL: process.env.DODO_MOCK_URL } : { environment: dodoEnv() }) });
}
function billingError(err: unknown): never {
  if (err instanceof ApiError) throw err;
  const e = err as { status?: number; name?: string };
  console.error('dodo', e?.name, e?.status ?? '');
  if (e?.status === 401 || e?.status === 403) throw new ApiError('billing_not_configured', 'Dodo Payments не принял ключ. Проверьте DODO_PAYMENTS_API_KEY.');
  throw new ApiError('internal', 'Не удалось связаться с Dodo Payments. Попробуйте ещё раз через минуту.');
}

export async function createCheckout(me: Me) {
  if (!dodoReady()) throw new ApiError('billing_not_configured');
  const ent = await getEntitlements(me.id);
  if (ent.source === 'subscription') throw new ApiError('already_subscribed');
  try {
    const api = dodo();
    let customerId = me.profile.dodoCustomerId;
    if (!customerId) {
      const c = await api.customers.create({ email: me.email, name: me.name || me.email });
      // Если два запроса пришли сразу, остаётся первый клиент.
      await db.update(s.profiles).set({ dodoCustomerId: c.customer_id }).where(and(eq(s.profiles.userId, me.id), sql`${s.profiles.dodoCustomerId} is null`));
      const [p] = await db.select({ id: s.profiles.dodoCustomerId }).from(s.profiles).where(eq(s.profiles.userId, me.id));
      customerId = p.id ?? c.customer_id;
    }
    const session = await api.checkoutSessions.create({
      product_cart: [{ product_id: process.env.DODO_PRO_PRODUCT_ID!, quantity: 1 }], customer: { customer_id: customerId }, billing_currency: 'USD',
      return_url: `${siteUrl()}/billing/success`, cancel_url: `${siteUrl()}/pricing`, metadata: { user_id: me.id },
    });
    if (!session.checkout_url) throw new Error('no checkout_url');
    return { url: session.checkout_url };
  } catch (err) { billingError(err); }
}
export async function portalUrl(me: Me) {
  if (!me.profile.dodoCustomerId) throw new ApiError('not_found', 'Подписки ещё не было, управлять нечем.');
  try { return { url: (await dodo().customers.customerPortal.create(me.profile.dodoCustomerId, { return_url: `${siteUrl()}/settings` })).link }; } catch (err) { billingError(err); }
}
export async function setCancel(me: Me, cancel: boolean) {
  const ent = await getEntitlements(me.id);
  if (ent.source !== 'subscription' || !ent.subscription) throw new ApiError('not_found', 'Активной подписки нет.');
  try {
    await dodo().subscriptions.update(ent.subscription.id, { cancel_at_next_billing_date: cancel });
    await db.update(s.subscriptions).set({ cancelAtPeriodEnd: cancel }).where(eq(s.subscriptions.dodoSubscriptionId, ent.subscription.id));
    return { cancelAtPeriodEnd: cancel };
  } catch (err) { billingError(err); }
}

export type SubData = { subscription_id: string; status: string; product_id: string; next_billing_date?: string | null; cancel_at_next_billing_date?: boolean | null; customer: { customer_id: string } };

/** Записывает состояние подписки. Событие старше последнего применённого ничего не меняет. */
export async function applySubscription(d: SubData, at: Date) {
  const [p] = await db.select({ userId: s.profiles.userId }).from(s.profiles).where(eq(s.profiles.dodoCustomerId, d.customer.customer_id));
  if (!p) return { applied: false as const, reason: 'unknown_customer' };
  if (process.env.DODO_PRO_PRODUCT_ID && d.product_id !== process.env.DODO_PRO_PRODUCT_ID) return { applied: false as const, reason: 'other_product' };
  await db.execute(sql`
    INSERT INTO subscriptions AS s (dodo_subscription_id, user_id, product_id, status, current_period_end, cancel_at_period_end, environment, last_event_at)
    VALUES (${d.subscription_id}, ${p.userId}, ${d.product_id}, ${d.status}, ${d.next_billing_date ?? at.toISOString()}::timestamptz, ${d.cancel_at_next_billing_date ?? false}, ${dodoEnv()}, ${at.toISOString()}::timestamptz)
    ON CONFLICT (dodo_subscription_id) DO UPDATE SET
      status = excluded.status, cancel_at_period_end = excluded.cancel_at_period_end,
      current_period_end = CASE WHEN excluded.status = 'active' THEN excluded.current_period_end ELSE s.current_period_end END,
      last_event_at = excluded.last_event_at
    WHERE s.last_event_at <= excluded.last_event_at AND s.user_id = excluded.user_id`);
  return { applied: true as const };
}

type Event = { type: string; timestamp: string | Date; data: unknown };
export async function handleEvent(e: Event) {
  const at = new Date(e.timestamp);
  if (e.type.startsWith('subscription.')) return applySubscription(e.data as SubData, at);
  if (e.type === 'refund.succeeded') {
    const r = e.data as { is_partial?: boolean; payment_id: string; customer?: { customer_id: string } };
    if (r.is_partial) return { applied: false as const, reason: 'partial_refund' };
    const pay = await dodo().payments.retrieve(r.payment_id);
    if (pay.subscription_id) await db.update(s.subscriptions).set({ accessRevokedAt: at }).where(eq(s.subscriptions.dodoSubscriptionId, pay.subscription_id));
    return { applied: !!pay.subscription_id };
  }
  return { applied: false as const, reason: 'ignored' };
}
/** Повтор того же webhook-id не обрабатывается второй раз. При ошибке событие можно повторить. */
export async function processOnce(webhookId: string, e: Event) {
  await db.insert(s.webhookEvents).values({ webhookId, type: e.type, payload: JSON.parse(JSON.stringify(e)) }).onConflictDoNothing();
  const [row] = await db.select({ done: s.webhookEvents.processedAt }).from(s.webhookEvents).where(eq(s.webhookEvents.webhookId, webhookId));
  if (row?.done) return { repeated: true };
  try {
    const r = await handleEvent(e);
    await db.update(s.webhookEvents).set({ processedAt: new Date(), error: 'reason' in r ? r.reason : null }).where(eq(s.webhookEvents.webhookId, webhookId));
    return r;
  } catch (err) {
    await db.update(s.webhookEvents).set({ error: err instanceof Error ? err.name : 'error' }).where(eq(s.webhookEvents.webhookId, webhookId));
    throw err;
  }
}
/** Сверка с Dodo, если webhook потерялся. Чужая подписка не примется: клиент берётся из профиля. */
export async function syncSubscription(me: Pick<Me, 'id' | 'profile'>) {
  const customer = me.profile.dodoCustomerId;
  if (!customer) return { found: false };
  try {
    const page = await dodo().subscriptions.list({ customer_id: customer });
    let found = false;
    for (const sub of page.items) if (sub.customer.customer_id === customer) { found = true; await applySubscription(sub as unknown as SubData, new Date()); }
    await db.update(s.subscriptions).set({ syncedAt: new Date() }).where(eq(s.subscriptions.userId, me.id));
    return { found };
  } catch (err) { billingError(err); }
}
