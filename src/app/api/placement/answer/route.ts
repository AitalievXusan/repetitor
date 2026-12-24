import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { ApiError, json, route } from '@/server/http';
import { answerExercise } from '@/server/learning';
import { apiMe } from '@/server/session';
const Body = z.object({ runId: z.uuid(), exerciseId: z.string().max(80), index: z.number().int().optional(), text: z.string().max(200).optional() });
export const POST = route(async (req) => {
  const me = await apiMe(), b = await json(req, Body);
  const [run] = await db.select({ k: s.quizRuns.kind }).from(s.quizRuns).where(and(eq(s.quizRuns.id, b.runId), eq(s.quizRuns.userId, me.id)));
  if (run?.k !== 'placement') throw new ApiError('not_found');
  await answerExercise(me.id, null, b.exerciseId, { index: b.index, text: b.text }, b.runId);
  return { ok: true };
});
