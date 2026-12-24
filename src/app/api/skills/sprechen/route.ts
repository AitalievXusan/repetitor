import { eq } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { checkSprechen, readAudio } from '@/server/ai/feedback';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, route } from '@/server/http';
import { markStep } from '@/server/learning';
import { apiMe } from '@/server/session';
export const maxDuration = 60;
export const POST = route(async (req) => {
  const me = await apiMe(), ent = await getEntitlements(me.id);
  if (!ent.skills) throw new ApiError('pro_required');
  const form = await req.formData(), blockId = String(form.get('blockId') ?? '');
  const fb = await checkSprechen(me.id, ent, blockId, await readAudio(form));
  const [block] = await db.select({ l: s.skillBlocks.lessonId }).from(s.skillBlocks).where(eq(s.skillBlocks.id, blockId));
  await markStep(me.id, block.l, 'sprechen');
  return fb;
});
