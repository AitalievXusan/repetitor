import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { audit } from '@/server/admin';
import { ApiError, json, route } from '@/server/http';
import { apiAdmin } from '@/server/session';
const line = z.string().trim().min(1).max(300);
const Body = z.object({ q: line, options: z.array(line).min(2).max(6).optional(), index: z.number().int().min(0).max(5).optional(), accept: z.array(line).min(1).max(12).optional(), article: z.enum(['der', 'die', 'das']).optional(), explanationRu: z.string().trim().min(1).max(600) });
/** Меняет вопрос, ответ и пояснение. Тип задания и пары остаются прежними. */
export const PATCH = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const me = await apiAdmin(), { id } = await params, b = await json(req, Body), [ex] = await db.select().from(s.exercises).where(eq(s.exercises.id, id));
  if (!ex) throw new ApiError('not_found');
  const prompt = { ...ex.prompt, q: b.q }, answer = { ...ex.answer };
  if (ex.type === 'single_choice') { if (b.options) prompt.options = b.options; if (b.index !== undefined) answer.index = b.index; if ((answer.index ?? 0) >= (prompt.options?.length ?? 0)) throw new ApiError('invalid_input', 'Отметьте верный вариант.'); }
  if ((ex.type === 'gap_fill' || ex.type === 'translate') && b.accept) answer.accept = b.accept;
  if (ex.type === 'article' && b.article) answer.article = b.article;
  await db.update(s.exercises).set({ prompt, answer, explanationRu: b.explanationRu, editedAt: new Date() }).where(eq(s.exercises.id, id));
  await audit(me.id, 'edit_exercise', id);
  return { ok: true };
});
