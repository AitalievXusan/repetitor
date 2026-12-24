import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { POST } from '@/app/api/webhooks/dodo/route';
import { db, schema as s } from '@/db';
import { getEntitlements } from '@/server/entitlements';
import { assertPaymentsMode } from '@/server/env';
import { prepare, student, wipe } from './helpers';

beforeAll(prepare, 60_000); beforeEach(wipe);
const iso = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
const event = (status: string, at: string, extra: object = {}) => ({ business_id: 'b', type: `subscription.${status}`, timestamp: at, data: { payload_type: 'Subscription', subscription_id: 'sub_1', status, product_id: 'pdt_pro', next_billing_date: iso(30), cancel_at_next_billing_date: false, customer: { customer_id: 'cus_1', email: 'x@example.com', name: 'x' }, ...extra } });
async function hook(e: object, id: string, valid = true) {
  const body = JSON.stringify(e), ts = String(Math.floor(Date.now() / 1000)), key = Buffer.from(process.env.DODO_PAYMENTS_WEBHOOK_KEY!.slice(6), 'base64');
  const sig = createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
  return (await POST(new Request('http://x/api/webhooks/dodo', { method: 'POST', body, headers: { 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${valid ? sig : 'AAAA' + sig.slice(4)}` } }))).status;
}
const plan = async (id: string) => (await getEntitlements(id)).plan;

describe('подписка', () => {
  it('неверная подпись получает 400 и ничего не меняет', async () => {
    const u = await student({ dodoCustomerId: 'cus_1' });
    expect(await hook(event('active', iso(0)), 'w1', false)).toBe(400);
    expect(await plan(u.id)).toBe('free'); expect(await db.select().from(s.webhookEvents)).toHaveLength(0);
  });
  it('active включает Pro, повтор и опоздавшее событие ничего не меняют', async () => {
    const u = await student({ dodoCustomerId: 'cus_1' });
    expect(await hook(event('active', iso(-1)), 'w1')).toBe(200); expect(await plan(u.id)).toBe('pro');
    expect(await hook(event('on_hold', iso(-0.5)), 'w2')).toBe(200); expect(await plan(u.id)).toBe('free');
    expect(await hook(event('active', iso(-1)), 'w1')).toBe(200); expect(await plan(u.id)).toBe('free');
    expect(await hook(event('active', iso(-0.8)), 'w3')).toBe(200); expect(await plan(u.id)).toBe('free');
    expect(await hook(event('active', iso(-0.1)), 'w4')).toBe(200); expect(await plan(u.id)).toBe('pro');
  });
  it('после отмены Pro работает до конца периода', async () => {
    const u = await student({ dodoCustomerId: 'cus_1' }); await hook(event('active', iso(-1)), 'w1'); await hook(event('cancelled', iso(-0.5), { next_billing_date: iso(90) }), 'w2');
    const ent = await getEntitlements(u.id); expect(ent.plan).toBe('pro'); expect(new Date(ent.until!).getTime()).toBeLessThan(Date.now() + 31 * 864e5);
    await db.update(s.subscriptions).set({ currentPeriodEnd: new Date(Date.now() - 1000) }).where(eq(s.subscriptions.userId, u.id)); expect(await plan(u.id)).toBe('free');
  });
  it('чужой клиент, другой продукт и live-подписка не дают Pro', async () => {
    const u = await student({ dodoCustomerId: 'cus_1' });
    await hook(event('active', iso(0), { customer: { customer_id: 'cus_other' } }), 'w1'); await hook(event('active', iso(0), { product_id: 'pdt_cheap' }), 'w2'); expect(await plan(u.id)).toBe('free');
    await hook(event('active', iso(0)), 'w3'); await db.update(s.subscriptions).set({ environment: 'live_mode' }); expect(await plan(u.id)).toBe('free');
  });
  it('live_mode без разрешения не запускается', () => {
    process.env.DODO_PAYMENTS_ENVIRONMENT = 'live_mode'; expect(assertPaymentsMode).toThrow(); process.env.DODO_PAYMENTS_ENVIRONMENT = 'test_mode'; expect(assertPaymentsMode).not.toThrow();
  });
});
