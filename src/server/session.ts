import 'server-only';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db, schema } from '@/db';
import { auth } from './auth';
import { ApiError } from './http';

export type Me = { id: string; name: string; email: string; emailVerified: boolean; profile: typeof schema.profiles.$inferSelect };

export const getMe = cache(async (): Promise<Me | null> => {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  let [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, s.user.id));
  if (!profile) [profile] = await db.insert(schema.profiles).values({ userId: s.user.id }).onConflictDoUpdate({ target: schema.profiles.userId, set: { userId: s.user.id } }).returning();
  return { id: s.user.id, name: s.user.name, email: s.user.email, emailVerified: s.user.emailVerified, profile };
});

/** Для страниц: уводит на вход или на онбординг. */
export async function requireMe({ onboarded = true } = {}): Promise<Me> {
  const me = await getMe();
  if (!me) redirect('/login');
  if (me.profile.blockedAt) redirect('/blocked');
  if (onboarded && !me.profile.onboardedAt) redirect('/onboarding');
  return me;
}
/** Для API: отвечает ошибкой. */
export async function apiMe(): Promise<Me> {
  const me = await getMe();
  if (!me) throw new ApiError('unauthenticated');
  if (me.profile.blockedAt) throw new ApiError('blocked');
  return me;
}
export async function requireAdmin(): Promise<Me> {
  const me = await requireMe({ onboarded: false });
  if (me.profile.role !== 'admin') redirect('/admin/claim');
  return me;
}
export async function apiAdmin(): Promise<Me> {
  const me = await apiMe();
  if (me.profile.role !== 'admin') throw new ApiError('forbidden');
  return me;
}
