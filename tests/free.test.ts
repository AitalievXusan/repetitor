import { eq, sql } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db, schema as s } from '@/db';
import { getEntitlements } from '@/server/entitlements';
import { answerExercise, canOpen, dailyQuiz, finishQuiz, getLesson, lessonQuiz, placementNext, practiceSet, runWithQuestions, unlockLesson, weakTopics } from '@/server/learning';
import { heartbeat, requireLearning, setTimezone } from '@/server/usage';
import { code, prepare, rewind, student, wipe } from './helpers';

beforeAll(prepare, 60_000); beforeEach(wipe);
describe('10 минут', () => {
  it('после 600 секунд учебный запрос получает daily_limit_reached', async () => {
    const u = await student(); await heartbeat(u.id);
    expect(await code(requireLearning(u.id))).toBe('ok');
    await db.update(s.dailyUsage).set({ secondsUsed: 600 }).where(eq(s.dailyUsage.userId, u.id));
    expect(await code(requireLearning(u.id))).toBe('daily_limit_reached');
  });
  it('две вкладки не удваивают время, свёрнутая на час вкладка его не тратит', async () => {
    const u = await student(); await heartbeat(u.id); await rewind(u.id, 15);
    const [a, b] = await Promise.all([heartbeat(u.id), heartbeat(u.id)]);
    expect(Math.max(a, b)).toBeGreaterThanOrEqual(15); expect(Math.max(a, b)).toBeLessThan(17);
    await rewind(u.id, 3600); expect(await code(requireLearning(u.id))).toBe('session_expired');
    expect(await heartbeat(u.id)).toBeLessThan(17);
  });
  it('смена пояса не даёт лишних минут в тот же день', async () => {
    const u = await student({ timezone: 'Asia/Tashkent' }); await heartbeat(u.id);
    await db.update(s.dailyUsage).set({ secondsUsed: 600 }).where(eq(s.dailyUsage.userId, u.id));
    await setTimezone(u.id, 'Pacific/Kiritimati'); await heartbeat(u.id);
    expect(await code(requireLearning(u.id))).toBe('daily_limit_reached');
    await db.update(s.profiles).set({ timezoneChangedAt: sql`now() - interval '2 days'` }).where(eq(s.profiles.userId, u.id)); await heartbeat(u.id);
    expect((await db.select().from(s.profiles).where(eq(s.profiles.userId, u.id)))[0].timezone).toBe('Pacific/Kiritimati');
  });
});
describe('5 уроков', () => {
  it('шестой не открывается даже двумя запросами сразу', async () => {
    const u = await student();
    for (const id of ['a1-01', 'a1-02', 'a2-01', 'b1-01']) await unlockLesson(u.id, id);
    const r = await Promise.all([code(unlockLesson(u.id, 'c1-01')), code(unlockLesson(u.id, 'c1-02')), code(unlockLesson(u.id, 'c1-03'))]);
    expect(r.filter((x) => x === 'ok')).toHaveLength(1); expect(r.filter((x) => x === 'free_lessons_exhausted')).toHaveLength(2);
    expect((await getEntitlements(u.id)).slots).toEqual({ used: 5, total: 5 });
    expect(await code(unlockLesson(u.id, 'a1-01'))).toBe('ok');
  });
  it('закрытый урок и навыки недоступны прямым запросом', async () => {
    const u = await student(), ent = await getEntitlements(u.id), l = (await getLesson('b2-01'))!;
    expect(await canOpen(u.id, ent, 'b2-01')).toBe(false);
    expect(await code(answerExercise(u.id, ent, l.exercises.find((e) => e.usage === 'quiz')!.id, { index: 0 }))).toBe('lesson_locked');
    expect(await code(answerExercise(u.id, ent, l.exercises.find((e) => e.usage === 'skill')!.id, { index: 0 }))).toBe('pro_required');
  });
});
describe('квизы', () => {
  it('верные ответы закрывают урок, в вопросах нет ключей', async () => {
    const u = await student(), run = await lessonQuiz(u.id, 'a1-01'), view = await runWithQuestions(run);
    expect(JSON.stringify(view)).not.toMatch(/"answer"|explanation|accept/);
    expect(view.questions.length).toBeGreaterThanOrEqual(8);
    const all = (await getLesson('a1-01'))!.exercises;
    for (const q of view.questions) { const ex = all.find((e) => e.id === q.id)!, a = ex.answer; const r = await answerExercise(u.id, null, q.id, { index: a.index, text: a.accept?.[0], words: a.accept?.[0].split(' '), pairs: a.pairs && Object.fromEntries(a.pairs), article: a.article }, run.id); expect(r.correct, `${q.id} ${q.prompt.q}`).toBe(true); }
    expect(await finishQuiz(u.id, run.id)).toMatchObject({ score: 100, passed: true });
    expect((await db.select().from(s.lessonProgress).where(eq(s.lessonProgress.userId, u.id)))[0].completedAt).not.toBeNull();
    expect(await code(answerExercise(u.id, null, view.questions[0].id, { index: 0 }, run.id))).toBe('not_found');
  });
  it('чужой квиз недоступен, квиз дня один на сутки', async () => {
    const a = await student(), b = await student(), run = await dailyQuiz(a.id, 'A2', 'Asia/Tashkent');
    expect(run.exerciseIds).toHaveLength(10); expect((await dailyQuiz(a.id, 'A2', 'Asia/Tashkent')).id).toBe(run.id);
    expect((await dailyQuiz(b.id, 'A2', 'Asia/Tashkent')).exerciseIds).toEqual(run.exerciseIds);
    expect(await code(finishQuiz(b.id, run.id))).toBe('not_found');
    expect((await dailyQuiz(b.id, 'C2', 'Asia/Tashkent')).exerciseIds).toHaveLength(10);
  });
  it('ошибки попадают в слабые темы, тренажёр берёт самую слабую', async () => {
    const u = await student({ level: 'A2' }), run = await dailyQuiz(u.id, 'A2', 'Asia/Tashkent');
    for (const id of run.exerciseIds) await answerExercise(u.id, null, id, { index: 99, text: 'xx', words: ['x'], pairs: {}, article: 'x' }, run.id);
    const w = await weakTopics(u.id); expect(w.length).toBeGreaterThan(0);
    const set = await practiceSet(u.id, 'A2'); expect(set.topic).toBe(w[0].topic); expect(set.exercises.length).toBeGreaterThan(0);
  });
});
it('тест на уровень: всё верно ведёт к C1, всё мимо к A0', async () => {
  const pass = async (right: boolean) => {
    const u = await student(); let r = await placementNext(u.id);
    while (!r.done) { for (const q of r.run.questions) { const [ex] = await db.select().from(s.exercises).where(eq(s.exercises.id, q.id)); await answerExercise(u.id, null, q.id, right ? { index: ex.answer.index, text: ex.answer.accept?.[0] } : { index: 99, text: '-' }, r.run.id); } r = await placementNext(u.id, r.run.id); }
    expect(await weakTopics(u.id)).toHaveLength(0); expect(await code(placementNext(u.id))).toBe('rate_limited');
    return r.level;
  };
  expect(await pass(true)).toBe('C1'); expect(await pass(false)).toBe('A0');
});
