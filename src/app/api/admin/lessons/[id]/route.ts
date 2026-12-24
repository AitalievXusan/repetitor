import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { audit } from '@/server/admin';
import { ApiError, json, route } from '@/server/http';
import { apiAdmin } from '@/server/session';
const Body = z.object({ titleDe: z.string().trim().min(1).max(120), titleRu: z.string().trim().min(1).max(160), goals: z.array(z.string().trim().min(1).max(160)).max(8), theoryMd: z.string().trim().min(1).max(20000), status: z.enum(['draft', 'published']) }).partial();
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const me = await apiAdmin(), { id } = await params, b = await json(req, Body);
  const [row] = await db.update(s.lessons).set({ ...b, editedAt: new Date(), updatedAt: new Date() }).where(eq(s.lessons.id, id)).returning({ id: s.lessons.id });
  if (!row) throw new ApiError('not_found');
  await audit(me.id, b.status && Object.keys(b).length === 1 ? (b.status === 'published' ? 'publish_lesson' : 'hide_lesson') : 'edit_lesson', id);
  return { ok: true };
});
