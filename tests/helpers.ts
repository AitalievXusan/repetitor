import { execFileSync } from 'node:child_process';
import { sql } from 'drizzle-orm';
import { db, schema as s } from '@/db';
let ready = false;
export function prepare() { if (ready) return; execFileSync('npx', ['tsx', 'scripts/db.ts'], { env: process.env, stdio: 'pipe' }); ready = true; }
export async function wipe() { await db.execute(sql`TRUNCATE "user", app_settings, webhook_events, audit_log, ai_usage RESTART IDENTITY CASCADE`); }
let n = 0;
export async function student(extra: Partial<typeof s.profiles.$inferInsert> = {}) {
  const id = `u${++n}-${Date.now()}`;
  await db.insert(s.user).values({ id, name: 'Тест', email: `${id}@example.com` });
  const [profile] = await db.insert(s.profiles).values({ userId: id, onboardedAt: new Date(), adultConfirmedAt: new Date(), ...extra }).returning();
  return { id, name: 'Тест', email: `${id}@example.com`, emailVerified: true, profile };
}
/** Сдвигает прошлый сигнал в прошлое, чтобы не ждать в тесте. */
export const rewind = (id: string, seconds: number) => db.execute(sql`UPDATE daily_usage SET last_tick_at = last_tick_at - make_interval(secs => ${seconds}) WHERE user_id = ${id}`);
export const code = (p: Promise<unknown>) => p.then(() => 'ok', (e) => e.code as string);
