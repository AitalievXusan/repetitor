import 'server-only';
import { and, count, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { dodoEnv } from './env';

export const FREE_SECONDS = 600;
export const FREE_SLOTS = 5;
export const AI_DAILY = { free: 60, pro: 500 } as const;

type Sub = typeof schema.subscriptions.$inferSelect;
export type Entitlements = {
  plan: 'free' | 'pro'; source: 'subscription' | 'grant' | null; until: string | null;
  subscription: { id: string; status: Sub['status']; periodEnd: string; cancelAtPeriodEnd: boolean } | null;
  seconds: { used: number; limit: number | null }; slots: { used: number; total: number } | null;
  skills: boolean; voice: boolean; chat: boolean; aiDaily: number;
};

export function subscriptionGivesPro(s: Pick<Sub, 'status' | 'currentPeriodEnd' | 'accessRevokedAt' | 'environment'>, now = new Date(), env = dodoEnv()) {
  if (s.accessRevokedAt || s.environment !== env) return false;
  if (s.status === 'active' || s.status === 'past_due') return true;
  return s.status === 'cancelled' && s.currentPeriodEnd > now;
}

/** Единственное место, где решается, что доступно пользователю. */
export async function getEntitlements(userId: string): Promise<Entitlements> {
  const [subs, grants, [used], [slots]] = await Promise.all([
    db.select().from(schema.subscriptions).where(eq(schema.subscriptions.userId, userId)).orderBy(desc(schema.subscriptions.lastEventAt)),
    db.select().from(schema.proGrants).where(and(eq(schema.proGrants.userId, userId), isNull(schema.proGrants.revokedAt), gt(schema.proGrants.until, new Date()))).orderBy(desc(schema.proGrants.until)).limit(1),
    db.select({ s: schema.dailyUsage.secondsUsed }).from(schema.dailyUsage).innerJoin(schema.profiles, eq(schema.profiles.userId, schema.dailyUsage.userId))
      .where(and(eq(schema.dailyUsage.userId, userId), sql`${schema.dailyUsage.day} = (now() at time zone ${schema.profiles.timezone})::date`)),
    db.select({ n: count() }).from(schema.lessonUnlocks).where(eq(schema.lessonUnlocks.userId, userId)),
  ]);
  const paid = subs.find((s) => subscriptionGivesPro(s)), last = paid ?? subs[0], grant = grants[0], pro = !!(paid || grant);
  return {
    plan: pro ? 'pro' : 'free', source: paid ? 'subscription' : grant ? 'grant' : null,
    until: paid ? paid.currentPeriodEnd.toISOString() : grant?.until.toISOString() ?? null,
    subscription: last ? { id: last.dodoSubscriptionId, status: last.status, periodEnd: last.currentPeriodEnd.toISOString(), cancelAtPeriodEnd: last.cancelAtPeriodEnd } : null,
    seconds: { used: Math.round(used?.s ?? 0), limit: pro ? null : FREE_SECONDS },
    slots: pro ? null : { used: slots.n, total: FREE_SLOTS },
    skills: pro, voice: pro, chat: true, aiDaily: pro ? AI_DAILY.pro : AI_DAILY.free,
  };
}
