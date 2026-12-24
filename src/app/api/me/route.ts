import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { LEVELS } from '@/lib/levels';
import { dodo } from '@/server/billing';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, json, route } from '@/server/http';
import { apiMe } from '@/server/session';
import { setTimezone, validTimezone } from '@/server/usage';

const Patch = z.object({ name: z.string().trim().min(1).max(60).optional(), level: z.enum(LEVELS).optional(), goal: z.string().trim().max(200).optional(), timezone: z.string().max(64).optional(), adult: z.literal(true).optional(), onboarded: z.literal(true).optional() });
export const PATCH = route(async (req) => {
  const me = await apiMe(), p = await json(req, Patch);
  if (p.timezone) { if (!validTimezone(p.timezone)) throw new ApiError('invalid_input', 'Такого часового пояса нет.'); await setTimezone(me.id, p.timezone); }
  if (p.name) await db.update(s.user).set({ name: p.name }).where(eq(s.user.id, me.id));
  const adultAt = me.profile.adultConfirmedAt ?? (p.adult ? new Date() : null);
  if (p.onboarded && !adultAt) throw new ApiError('invalid_input', 'Подтвердите, что вам есть 18 лет.');
  await db.update(s.profiles).set({ ...(p.level && { level: p.level }), ...(p.goal !== undefined && { goal: p.goal || null }), adultConfirmedAt: adultAt, ...(p.onboarded && !me.profile.onboardedAt && { onboardedAt: new Date() }) }).where(eq(s.profiles.userId, me.id));
  return { ok: true };
});
/** Сначала отменяется подписка в Dodo, потом каскадом удаляются все данные. */
export const DELETE = route(async (req) => {
  const me = await apiMe(), { confirm } = await json(req, z.object({ confirm: z.string() }));
  if (confirm.trim().toLowerCase() !== me.email.toLowerCase()) throw new ApiError('invalid_input', 'Введите свой email, чтобы подтвердить удаление.');
  const ent = await getEntitlements(me.id);
  if (ent.source === 'subscription' && ent.subscription && !ent.subscription.cancelAtPeriodEnd) {
    try { await dodo().subscriptions.update(ent.subscription.id, { cancel_at_next_billing_date: true }); } catch { throw new ApiError('internal', 'Не удалось отменить подписку, поэтому аккаунт не удалён. Попробуйте ещё раз через минуту.'); }
  }
  await db.delete(s.user).where(eq(s.user.id, me.id));
  return { ok: true };
});
