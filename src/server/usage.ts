import 'server-only';
import { eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { FREE_SECONDS, getEntitlements } from './entitlements';
import { ApiError } from './http';

/** Новый часовой пояс вступает в силу со следующих суток по старому поясу. */
async function applyTimezone(userId: string) {
  await db.update(schema.profiles).set({ timezone: sql`${schema.profiles.pendingTimezone}`, pendingTimezone: null, timezoneChangedAt: null })
    .where(sql`${schema.profiles.userId} = ${userId} and ${schema.profiles.pendingTimezone} is not null and (now() at time zone ${schema.profiles.timezone})::date > (${schema.profiles.timezoneChangedAt} at time zone ${schema.profiles.timezone})::date`);
}

/** Прибавляет время с прошлого сигнала. Пауза дольше 45 секунд не считается, две вкладки не удваивают время. */
export async function heartbeat(userId: string) {
  await applyTimezone(userId);
  const { rows } = await db.execute<{ seconds_used: string }>(sql`
    INSERT INTO daily_usage AS d (user_id, day)
    SELECT p.user_id, (now() AT TIME ZONE p.timezone)::date FROM profiles p WHERE p.user_id = ${userId}
    ON CONFLICT (user_id, day) DO UPDATE SET
      seconds_used = d.seconds_used + CASE WHEN now() - d.last_tick_at <= interval '45 seconds' THEN EXTRACT(EPOCH FROM now() - d.last_tick_at) ELSE 0 END,
      last_tick_at = now()
    RETURNING seconds_used`);
  return Number(rows[0]?.seconds_used ?? 0);
}

/** Пускает к учебному API: у Free должно остаться время и идти занятие. */
export async function requireLearning(userId: string) {
  const ent = await getEntitlements(userId);
  if (ent.plan === 'pro') return ent;
  const { rows } = await db.execute<{ used: string; fresh: boolean }>(sql`
    SELECT d.seconds_used AS used, now() - d.last_tick_at <= interval '45 seconds' AS fresh
    FROM daily_usage d JOIN profiles p USING (user_id)
    WHERE d.user_id = ${userId} AND d.day = (now() AT TIME ZONE p.timezone)::date`);
  if (rows[0] && Number(rows[0].used) >= FREE_SECONDS) throw new ApiError('daily_limit_reached');
  if (!rows[0]?.fresh) throw new ApiError('session_expired');
  return ent;
}

export async function setTimezone(userId: string, tz: string) {
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  if (!p || p.timezone === tz) { await db.update(schema.profiles).set({ pendingTimezone: null, timezoneChangedAt: null }).where(eq(schema.profiles.userId, userId)); return; }
  await db.update(schema.profiles).set(p.onboardedAt ? { pendingTimezone: tz, timezoneChangedAt: new Date() } : { timezone: tz }).where(eq(schema.profiles.userId, userId));
}
export const validTimezone = (tz: string) => { try { new Intl.DateTimeFormat('ru', { timeZone: tz }); return true; } catch { return false; } };
