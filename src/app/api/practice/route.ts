import { z } from 'zod';
import { TOPICS } from '@/lib/topics';
import { json, route } from '@/server/http';
import { practiceSet } from '@/server/learning';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
export const POST = route(async (req) => {
  const me = await apiMe(), { topic } = await json(req, z.object({ topic: z.enum(Object.keys(TOPICS) as [string, ...string[]]).optional() }));
  await requireLearning(me.id);
  return practiceSet(me.id, me.profile.level, topic);
});
