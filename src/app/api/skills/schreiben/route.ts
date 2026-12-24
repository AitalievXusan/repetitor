import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { checkSchreiben } from '@/server/ai/feedback';
import { getEntitlements } from '@/server/entitlements';
import { json, route } from '@/server/http';
import { markStep } from '@/server/learning';
import { apiMe } from '@/server/session';
export const maxDuration = 60;
export const POST = route(async (req) => {
  const me = await apiMe(), b = await json(req, z.object({ blockId: z.string().max(60), text: z.string().trim().min(10).max(6000) }));
  const fb = await checkSchreiben(me.id, await getEntitlements(me.id), b.blockId, b.text);
  const [block] = await db.select({ l: s.skillBlocks.lessonId }).from(s.skillBlocks).where(eq(s.skillBlocks.id, b.blockId));
  await markStep(me.id, block.l, 'schreiben');
  return fb;
});
