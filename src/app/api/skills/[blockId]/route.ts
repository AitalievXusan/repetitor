import { asc, eq } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, route } from '@/server/http';
import { toPublic } from '@/server/learning';
import { apiMe } from '@/server/session';
type C = { params: Promise<{ blockId: string }> };
/** Расшифровка Hören сразу не отдаётся: она открывается после ответов. */
export const GET = route<C>(async (_req, { params }) => {
  const me = await apiMe();
  if (!(await getEntitlements(me.id)).skills) throw new ApiError('pro_required');
  const { blockId } = await params, [b] = await db.select().from(s.skillBlocks).where(eq(s.skillBlocks.id, blockId));
  if (!b) throw new ApiError('not_found');
  const ex = await db.select().from(s.exercises).where(eq(s.exercises.blockId, blockId)).orderBy(asc(s.exercises.position));
  const { text, ...content } = b.content;
  return { id: b.id, lessonId: b.lessonId, skill: b.skill, audioUrl: b.audioUrl, content: b.skill === 'hoeren' ? content : { ...content, text }, exercises: ex.map(toPublic) };
});
