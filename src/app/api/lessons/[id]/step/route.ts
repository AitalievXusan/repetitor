import { z } from 'zod';
import { SKILLS } from '@/lib/content-types';
import { ApiError, json, route } from '@/server/http';
import { canOpen, markStep } from '@/server/learning';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
type C = { params: Promise<{ id: string }> };
/** Шаг «quiz» здесь не принимается: его закрывает только результат квиза. */
export const POST = route<C>(async (req, { params }) => {
  const me = await apiMe(), { id } = await params, { step } = await json(req, z.object({ step: z.enum(['theorie', 'woerter', 'uebung', ...SKILLS]) })), ent = await requireLearning(me.id);
  if (!(await canOpen(me.id, ent, id))) throw new ApiError('lesson_locked');
  await markStep(me.id, id, step);
  return { ok: true };
});
