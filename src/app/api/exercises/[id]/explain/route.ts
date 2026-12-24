import { and, desc, eq } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import type { ExerciseType, SubmittedAnswer } from '@/lib/content-types';
import { explain } from '@/server/ai/feedback';
import { solutionOf } from '@/server/grading';
import { ApiError, route } from '@/server/http';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
type C = { params: Promise<{ id: string }> };
const said = (a: SubmittedAnswer, options?: string[]) => a.text ?? a.article ?? a.words?.join(' ') ?? (a.index !== undefined ? options?.[a.index] ?? '' : JSON.stringify(a.pairs ?? {}));
/** Объясняет последнюю ошибку. До попытки ответить ключ не раскрывается. */
export const POST = route<C>(async (_req, { params }) => {
  const me = await apiMe(), { id } = await params, ent = await requireLearning(me.id);
  const [row] = await db.select({ ex: s.exercises, answer: s.exerciseAttempts.answer }).from(s.exerciseAttempts).innerJoin(s.exercises, eq(s.exercises.id, s.exerciseAttempts.exerciseId)).where(and(eq(s.exerciseAttempts.userId, me.id), eq(s.exerciseAttempts.exerciseId, id))).orderBy(desc(s.exerciseAttempts.id)).limit(1);
  if (!row) throw new ApiError('not_found');
  const a = row.answer as SubmittedAnswer;
  return { text: await explain(me.id, ent, { task: row.ex.prompt.q, answer: said(a, row.ex.prompt.options).slice(0, 400), solution: solutionOf(row.ex.type as ExerciseType, row.ex.prompt, row.ex.answer), rule: row.ex.explanationRu }) };
});
