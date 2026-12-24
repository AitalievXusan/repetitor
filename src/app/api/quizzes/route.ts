import { z } from 'zod';
import { ApiError, json, route } from '@/server/http';
import { canOpen, dailyQuiz, lessonQuiz, runWithQuestions } from '@/server/learning';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
const Body = z.union([z.object({ kind: z.literal('daily') }), z.object({ kind: z.literal('lesson'), lessonId: z.string().max(40) })]);
export const POST = route(async (req) => {
  const me = await apiMe(), b = await json(req, Body), ent = await requireLearning(me.id);
  if (b.kind === 'daily') return runWithQuestions(await dailyQuiz(me.id, me.profile.level, me.profile.timezone));
  if (!(await canOpen(me.id, ent, b.lessonId))) throw new ApiError('lesson_locked');
  return runWithQuestions(await lessonQuiz(me.id, b.lessonId));
});
