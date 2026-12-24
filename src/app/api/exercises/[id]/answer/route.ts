import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { checkTranslation } from '@/server/ai/feedback';
import { json, route } from '@/server/http';
import { answerExercise, recordTopic } from '@/server/learning';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
type C = { params: Promise<{ id: string }> };
const Body = z.object({ runId: z.uuid().optional(), answer: z.object({ index: z.number().int().min(0).max(20).optional(), text: z.string().max(400).optional(), words: z.array(z.string().max(60)).max(40).optional(), pairs: z.record(z.string().max(120), z.string().max(120)).optional(), article: z.enum(['der', 'die', 'das']).optional() }) });
export const POST = route<C>(async (req, { params }) => {
  const me = await apiMe(), { id } = await params, b = await json(req, Body), ent = await requireLearning(me.id);
  const r = await answerExercise(me.id, ent, id, b.answer, b.runId);
  // Свой вариант перевода проверяет AI. Квизы сравниваются только с ключом, чтобы итог был одинаковым для всех.
  if (!r.correct && !b.runId && b.answer.text && b.answer.text.trim().split(/\s+/).length > 1) {
    const [ex] = await db.select().from(s.exercises).where(eq(s.exercises.id, id));
    if (ex.type === 'translate') {
      const ai = await checkTranslation(me.id, ent, ex.prompt.q, ex.answer.accept ?? [], b.answer.text);
      if (ai?.ok) { await recordTopic(me.id, ex.topic, true); return { ...r, correct: true, note: `Так тоже верно. ${ai.note_ru}` }; }
      if (ai?.note_ru) return { ...r, note: ai.note_ru };
    }
  }
  return r;
});
