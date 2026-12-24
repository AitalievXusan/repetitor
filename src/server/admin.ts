import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { and, count, eq, isNull, sql } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { ApiError } from './http';
import type { Me } from './session';

export const audit = (actorId: string, action: string, target = '', details: object = {}) => db.insert(s.auditLog).values({ actorId, action, target, details });
export const hashCode = (code: string) => createHash('sha256').update(code.trim().toUpperCase()).digest('hex');

/** Первый администратор подтверждает, что сайт его: код виден только в журнале сборки. Код одноразовый. */
export async function claimAdmin(me: Me, code: string) {
  const [tries] = await db.select({ n: count() }).from(s.auditLog).where(and(eq(s.auditLog.action, 'claim_failed'), sql`${s.auditLog.createdAt} > now() - interval '1 hour'`));
  if (tries.n >= 10) throw new ApiError('rate_limited', 'Слишком много попыток. Подождите час.');
  const [row] = await db.select({ v: s.appSettings.value }).from(s.appSettings).where(eq(s.appSettings.key, 'owner_code_hash'));
  if (!row) throw new ApiError('not_found', 'Администратор уже назначен. Попросите его выдать вам доступ.');
  const a = Buffer.from(String(row.v)), b = Buffer.from(hashCode(code));
  if (a.length !== b.length || !timingSafeEqual(a, b)) { await audit(me.id, 'claim_failed', me.id); throw new ApiError('invalid_input', 'Код не подошёл.'); }
  // Удаление строки решает гонку: код сработает только у одного.
  const gone = await db.delete(s.appSettings).where(eq(s.appSettings.key, 'owner_code_hash')).returning({ k: s.appSettings.key });
  if (!gone.length) throw new ApiError('not_found', 'Код уже использован.');
  await db.update(s.profiles).set({ role: 'admin' }).where(eq(s.profiles.userId, me.id));
  await audit(me.id, 'claim_admin', me.id);
}

export type UserAction = 'grant' | 'revoke' | 'reset_minutes' | 'reset_lessons' | 'block' | 'unblock' | 'make_admin' | 'remove_admin';
export async function userAction(actor: Me, userId: string, action: UserAction, days = 30, reason = '') {
  const [p] = await db.select().from(s.profiles).where(eq(s.profiles.userId, userId));
  if (!p) throw new ApiError('not_found', 'Такого ученика нет.');
  if (actor.id === userId && (action === 'block' || action === 'remove_admin')) throw new ApiError('invalid_input', 'Себя заблокировать или разжаловать нельзя.');
  const mine = eq(s.profiles.userId, userId);
  switch (action) {
    case 'grant': await db.insert(s.proGrants).values({ userId, until: new Date(Date.now() + days * 864e5), reason, grantedBy: actor.id }); break;
    case 'revoke': await db.update(s.proGrants).set({ revokedAt: new Date() }).where(and(eq(s.proGrants.userId, userId), isNull(s.proGrants.revokedAt))); break;
    case 'reset_minutes': await db.execute(sql`UPDATE daily_usage SET seconds_used = 0 WHERE user_id = ${userId} AND day = (now() AT TIME ZONE ${p.timezone})::date`); break;
    case 'reset_lessons': await db.delete(s.lessonUnlocks).where(eq(s.lessonUnlocks.userId, userId)); break;
    case 'block': await db.update(s.profiles).set({ blockedAt: new Date() }).where(mine); await db.delete(s.session).where(eq(s.session.userId, userId)); break;
    case 'unblock': await db.update(s.profiles).set({ blockedAt: null }).where(mine); break;
    case 'make_admin': await db.update(s.profiles).set({ role: 'admin' }).where(mine); break;
    case 'remove_admin': await db.update(s.profiles).set({ role: 'student' }).where(mine); break;
  }
  await audit(actor.id, action, userId, action === 'grant' ? { days, reason } : {});
}
