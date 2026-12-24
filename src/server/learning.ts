import 'server-only';
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import type { ExerciseType, PublicExercise, SubmittedAnswer } from '@/lib/content-types';
import { LEVELS, type Level } from '@/lib/levels';
import { FREE_SLOTS, type Entitlements } from './entitlements';
import { grade } from './grading';
import { ApiError } from './http';

export type LessonRow = typeof s.lessons.$inferSelect;
type Ex = typeof s.exercises.$inferSelect;
export const toPublic = (e: Ex): PublicExercise => ({ id: e.id, type: e.type as ExerciseType, topic: e.topic, prompt: e.prompt });
export const PASS = 60;

export async function lessonCards(userId: string, ent: Entitlements, level?: Level) {
  const rows = await db.select({ id: s.lessons.id, level: s.lessons.level, position: s.lessons.position, titleDe: s.lessons.titleDe, titleRu: s.lessons.titleRu, goals: s.lessons.goals, slot: s.lessonUnlocks.slot, steps: s.lessonProgress.stepsDone, best: s.lessonProgress.bestQuiz, done: s.lessonProgress.completedAt, seen: s.lessonProgress.updatedAt })
    .from(s.lessons)
    .leftJoin(s.lessonUnlocks, and(eq(s.lessonUnlocks.lessonId, s.lessons.id), eq(s.lessonUnlocks.userId, userId)))
    .leftJoin(s.lessonProgress, and(eq(s.lessonProgress.lessonId, s.lessons.id), eq(s.lessonProgress.userId, userId)))
    .where(and(eq(s.lessons.status, 'published'), level ? eq(s.lessons.level, level) : undefined)).orderBy(asc(s.lessons.level), asc(s.lessons.position));
  return rows.map((r) => ({ ...r, open: ent.plan === 'pro' || r.slot !== null }));
}
export type LessonCard = Awaited<ReturnType<typeof lessonCards>>[number];

export async function canOpen(userId: string, ent: Entitlements, lessonId: string) {
  if (ent.plan === 'pro') return true;
  const [u] = await db.select({ slot: s.lessonUnlocks.slot }).from(s.lessonUnlocks).where(and(eq(s.lessonUnlocks.userId, userId), eq(s.lessonUnlocks.lessonId, lessonId)));
  return !!u;
}

/** Занимает один из пяти хвостиков. Предел держит сама база: slot от 1 до 5 и уникален для пользователя. */
export async function unlockLesson(userId: string, lessonId: string) {
  const [l] = await db.select({ id: s.lessons.id }).from(s.lessons).where(and(eq(s.lessons.id, lessonId), eq(s.lessons.status, 'published')));
  if (!l) throw new ApiError('not_found');
  const attempt = () => db.execute(sql`INSERT INTO lesson_unlocks (user_id, lesson_id, slot) SELECT ${userId}, ${lessonId}, count(*) + 1 FROM lesson_unlocks WHERE user_id = ${userId} HAVING count(*) < ${FREE_SLOTS} ON CONFLICT (user_id, lesson_id) DO NOTHING RETURNING slot`);
  let r;
  try { r = await attempt(); } catch { r = await attempt(); } // два запроса сразу: второй ловит занятый слот и повторяет
  if (!r.rows.length) {
    const [mine] = await db.select().from(s.lessonUnlocks).where(and(eq(s.lessonUnlocks.userId, userId), eq(s.lessonUnlocks.lessonId, lessonId)));
    if (!mine) throw new ApiError('free_lessons_exhausted');
  }
}

export async function getLesson(id: string) {
  const [lesson] = await db.select().from(s.lessons).where(and(eq(s.lessons.id, id), eq(s.lessons.status, 'published')));
  if (!lesson) return null;
  const [blocks, exercises] = await Promise.all([
    db.select().from(s.skillBlocks).where(eq(s.skillBlocks.lessonId, id)),
    db.select().from(s.exercises).where(eq(s.exercises.lessonId, id)).orderBy(asc(s.exercises.position)),
  ]);
  return { lesson, blocks, exercises };
}

export async function markStep(userId: string, lessonId: string, step: string, quiz?: number) {
  await db.execute(sql`
    INSERT INTO lesson_progress AS p (user_id, lesson_id, steps_done, best_quiz, completed_at)
    VALUES (${userId}, ${lessonId}, ${JSON.stringify([step])}::jsonb, ${quiz ?? null}, NULL)
    ON CONFLICT (user_id, lesson_id) DO UPDATE SET
      steps_done = CASE WHEN p.steps_done @> ${JSON.stringify([step])}::jsonb THEN p.steps_done ELSE p.steps_done || ${JSON.stringify([step])}::jsonb END,
      best_quiz = GREATEST(p.best_quiz, ${quiz ?? null}::smallint), updated_at = now()`);
  await db.execute(sql`UPDATE lesson_progress SET completed_at = now() WHERE user_id = ${userId} AND lesson_id = ${lessonId} AND completed_at IS NULL AND best_quiz >= ${PASS}`);
}

export async function recordTopic(userId: string, topic: string, ok: boolean) {
  await db.insert(s.mistakes).values({ userId, topic, wrong: ok ? 0 : 1, correct: ok ? 1 : 0 })
    .onConflictDoUpdate({ target: [s.mistakes.userId, s.mistakes.topic], set: { wrong: sql`${s.mistakes.wrong} + ${ok ? 0 : 1}`, correct: sql`${s.mistakes.correct} + ${ok ? 1 : 0}`, lastAt: new Date() } });
}

export async function weakTopics(userId: string, n = 5) {
  const total = sql<number>`${s.mistakes.wrong} + ${s.mistakes.correct}`;
  return db.select({ topic: s.mistakes.topic, wrong: s.mistakes.wrong, total }).from(s.mistakes).where(and(eq(s.mistakes.userId, userId), sql`${s.mistakes.wrong} > 0`))
    .orderBy(desc(sql`(${s.mistakes.wrong} + 0.5)::float / (${s.mistakes.wrong} + ${s.mistakes.correct} + 1)`), desc(s.mistakes.wrong)).limit(n);
}

/** Проверяет ответ. Доступ к упражнению урока такой же, как к самому уроку. */
export async function answerExercise(userId: string, ent: Entitlements | null, exerciseId: string, answer: SubmittedAnswer, runId?: string) {
  const [ex] = await db.select().from(s.exercises).where(eq(s.exercises.id, exerciseId));
  if (!ex) throw new ApiError('not_found');
  let run: typeof s.quizRuns.$inferSelect | undefined;
  if (runId) {
    [run] = await db.select().from(s.quizRuns).where(and(eq(s.quizRuns.id, runId), eq(s.quizRuns.userId, userId)));
    if (!run || run.finishedAt || !run.exerciseIds.includes(exerciseId)) throw new ApiError('not_found');
    const [old] = await db.select({ id: s.exerciseAttempts.id }).from(s.exerciseAttempts).where(and(eq(s.exerciseAttempts.quizRunId, runId), eq(s.exerciseAttempts.exerciseId, exerciseId)));
    if (old) throw new ApiError('invalid_input');
  } else if (ent) {
    if (ex.usage === 'skill' && !ent.skills) throw new ApiError('pro_required');
    if (ex.usage === 'quiz' && ex.lessonId && !(await canOpen(userId, ent, ex.lessonId))) throw new ApiError('lesson_locked');
  }
  const result = grade({ type: ex.type as ExerciseType, prompt: ex.prompt, answer: ex.answer, explanationRu: ex.explanationRu }, answer);
  await db.insert(s.exerciseAttempts).values({ userId, exerciseId, quizRunId: runId ?? null, answer, isCorrect: result.correct });
  if (run?.kind !== 'placement') await recordTopic(userId, ex.topic, result.correct);
  return result;
}

const pool = (level: Level): Level => (level === 'C2' ? 'C1' : level);

/** Квиз дня: один набор на уровень в сутки, для всех одинаковый. */
export async function dailyQuiz(userId: string, level: Level, timezone: string) {
  const { rows } = await db.execute<{ day: string }>(sql`select (now() at time zone ${timezone})::date::text as day`); const day = rows[0].day;
  const [old] = await db.select().from(s.quizRuns).where(and(eq(s.quizRuns.userId, userId), eq(s.quizRuns.kind, 'daily'), eq(s.quizRuns.day, day))).orderBy(desc(s.quizRuns.createdAt)).limit(1);
  if (old) return old;
  const ids = await db.select({ id: s.exercises.id }).from(s.exercises).where(and(eq(s.exercises.level, pool(level)), inArray(s.exercises.usage, ['quiz', 'bank']))).orderBy(sql`md5(${s.exercises.id} || ${day})`).limit(10);
  const [run] = await db.insert(s.quizRuns).values({ userId, kind: 'daily', level, day, exerciseIds: ids.map((x) => x.id) }).returning();
  return run;
}
export async function lessonQuiz(userId: string, lessonId: string) {
  const list = await db.select({ id: s.exercises.id, level: s.exercises.level }).from(s.exercises).where(and(eq(s.exercises.lessonId, lessonId), eq(s.exercises.usage, 'quiz'))).orderBy(asc(s.exercises.position));
  if (!list.length) throw new ApiError('not_found');
  const [run] = await db.insert(s.quizRuns).values({ userId, kind: 'lesson', lessonId, level: list[0].level, exerciseIds: list.map((x) => x.id) }).returning();
  return run;
}
export async function runWithQuestions(run: typeof s.quizRuns.$inferSelect) {
  const [exs, answered] = await Promise.all([
    run.exerciseIds.length ? db.select().from(s.exercises).where(inArray(s.exercises.id, run.exerciseIds)) : [],
    db.select({ id: s.exerciseAttempts.exerciseId, ok: s.exerciseAttempts.isCorrect }).from(s.exerciseAttempts).where(eq(s.exerciseAttempts.quizRunId, run.id)),
  ]);
  const by = new Map(exs.map((e) => [e.id, e]));
  return { id: run.id, kind: run.kind, lessonId: run.lessonId, score: run.score, finished: !!run.finishedAt, questions: run.exerciseIds.map((id) => by.get(id)).filter((e): e is Ex => !!e).map(toPublic), answered: answered.map((a) => ({ id: a.id, ok: a.ok })) };
}
export type QuizRun = Awaited<ReturnType<typeof runWithQuestions>>;

export async function finishQuiz(userId: string, runId: string) {
  const [run] = await db.select().from(s.quizRuns).where(and(eq(s.quizRuns.id, runId), eq(s.quizRuns.userId, userId)));
  if (!run) throw new ApiError('not_found');
  if (run.finishedAt) return { score: run.score ?? 0, passed: (run.score ?? 0) >= PASS, lessonId: run.lessonId };
  const [r] = await db.select({ ok: count() }).from(s.exerciseAttempts).where(and(eq(s.exerciseAttempts.quizRunId, runId), eq(s.exerciseAttempts.isCorrect, true)));
  const score = Math.round((r.ok / Math.max(1, run.exerciseIds.length)) * 100);
  await db.update(s.quizRuns).set({ score, finishedAt: new Date() }).where(eq(s.quizRuns.id, runId));
  if (run.lessonId) await markStep(userId, run.lessonId, 'quiz', score);
  return { score, passed: score >= PASS, lessonId: run.lessonId };
}

/** Тренажёр: задачи по теме, на уровне ученика и ниже. */
export async function practiceSet(userId: string, level: Level, topic?: string, n = 8) {
  const weak = topic ?? (await weakTopics(userId, 1))[0]?.topic, max = LEVELS.indexOf(pool(level));
  const pick = (t?: string) => db.select().from(s.exercises).where(and(inArray(s.exercises.usage, ['practice', 'quiz', 'bank']), t ? eq(s.exercises.topic, t) : eq(s.exercises.level, pool(level)), t ? inArray(s.exercises.level, LEVELS.slice(0, max + 1) as Level[]) : undefined)).orderBy(sql`random()`).limit(n);
  let list = await pick(weak); if (!list.length) list = await pick();
  return { topic: list.length && weak && list[0].topic === weak ? weak : null, exercises: list.map(toPublic) };
}
export async function practiceTopics(level: Level) {
  const max = LEVELS.indexOf(pool(level));
  return (await db.selectDistinct({ topic: s.exercises.topic }).from(s.exercises).where(and(inArray(s.exercises.usage, ['practice', 'quiz', 'bank']), inArray(s.exercises.level, LEVELS.slice(0, max + 1) as Level[])))).map((r) => r.topic);
}

/** Тест на уровень: по четыре вопроса на блок, 3 верных открывают следующий. */
const BLOCKS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
export async function placementNext(userId: string, runId?: string): Promise<{ done: true; level: Level } | { done: false; run: QuizRun; level: Level; step: number; steps: number }> {
  const start = async (level: Level) => {
    const ids = await db.select({ id: s.exercises.id }).from(s.exercises).where(and(eq(s.exercises.level, level), eq(s.exercises.usage, 'quiz'), inArray(s.exercises.type, ['single_choice', 'gap_fill']))).orderBy(sql`random()`).limit(4);
    const [run] = await db.insert(s.quizRuns).values({ userId, kind: 'placement', level, exerciseIds: ids.map((x) => x.id) }).returning();
    return { done: false as const, run: await runWithQuestions(run), level, step: BLOCKS.indexOf(level) + 1, steps: BLOCKS.length };
  };
  if (!runId) {
    const [last] = await db.select({ at: s.quizRuns.finishedAt }).from(s.quizRuns).where(and(eq(s.quizRuns.userId, userId), eq(s.quizRuns.kind, 'placement'), isNotNull(s.quizRuns.finishedAt), sql`${s.quizRuns.finishedAt} > now() - interval '7 days'`)).limit(1);
    if (last) throw new ApiError('rate_limited', 'Тест можно проходить раз в 7 дней. Уровень всегда можно сменить вручную в настройках.');
    return start('A1');
  }
  const [run] = await db.select().from(s.quizRuns).where(and(eq(s.quizRuns.id, runId), eq(s.quizRuns.userId, userId), eq(s.quizRuns.kind, 'placement')));
  if (!run) throw new ApiError('not_found');
  const [r] = await db.select({ ok: count() }).from(s.exerciseAttempts).where(and(eq(s.exerciseAttempts.quizRunId, runId), eq(s.exerciseAttempts.isCorrect, true)));
  const next = BLOCKS[BLOCKS.indexOf(run.level) + 1];
  if (r.ok >= 3 && next) { await db.update(s.quizRuns).set({ score: r.ok * 25 }).where(eq(s.quizRuns.id, runId)); return start(next); }
  await db.update(s.quizRuns).set({ score: r.ok * 25, finishedAt: new Date() }).where(eq(s.quizRuns.id, runId));
  const level: Level = run.level === 'A1' && r.ok <= 1 ? 'A0' : run.level;
  await db.update(s.profiles).set({ level }).where(eq(s.profiles.userId, userId));
  return { done: true, level };
}
