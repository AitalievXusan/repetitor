import { and, eq } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, route } from '@/server/http';
import { apiMe } from '@/server/session';
type C = { params: Promise<{ blockId: string }> };
export const GET = route<C>(async (_req, { params }) => {
  const me = await apiMe(), { blockId } = await params;
  if (!(await getEntitlements(me.id)).skills) throw new ApiError('pro_required');
  const [tried] = await db.select({ id: s.exerciseAttempts.id }).from(s.exerciseAttempts).innerJoin(s.exercises, eq(s.exercises.id, s.exerciseAttempts.exerciseId)).where(and(eq(s.exerciseAttempts.userId, me.id), eq(s.exercises.blockId, blockId))).limit(1);
  if (!tried) throw new ApiError('invalid_input', 'Сначала ответьте хотя бы на один вопрос, потом откроется текст.');
  const [b] = await db.select({ c: s.skillBlocks.content }).from(s.skillBlocks).where(eq(s.skillBlocks.id, blockId));
  return { text: b?.c.text ?? '' };
});
