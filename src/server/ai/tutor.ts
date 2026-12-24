import 'server-only';
import { createTextStreamResponse, isStepCount, streamText, tool, toTextStream } from 'ai';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import { LEVELS, type Level } from '@/lib/levels';
import { TOPICS, topicLabel } from '@/lib/topics';
import type { Entitlements } from '../entitlements';
import { ApiError } from '../http';
import { recordTopic, weakTopics } from '../learning';
import type { Me } from '../session';
import { aiError, model, reserve, settle } from './client';
import { tutorPrompt, wrap } from './prompts';

export async function ownThread(userId: string, threadId?: string, lessonId?: string) {
  if (threadId) {
    const [th] = await db.select().from(s.chatThreads).where(and(eq(s.chatThreads.id, threadId), eq(s.chatThreads.userId, userId)));
    if (!th) throw new ApiError('not_found');
    return th;
  }
  const [th] = await db.insert(s.chatThreads).values({ userId, lessonId: lessonId ?? null }).returning();
  return th;
}
export async function threadMessages(threadId: string, n = 20) {
  return (await db.select({ id: s.chatMessages.id, role: s.chatMessages.role, content: s.chatMessages.content }).from(s.chatMessages).where(eq(s.chatMessages.threadId, threadId)).orderBy(desc(s.chatMessages.id)).limit(n)).reverse();
}

/** Инструменты видят только этого ученика: его id берётся из сессии, а не из слов модели. */
export function tutorTools(me: Pick<Me, 'id' | 'profile'>, ent: Entitlements) {
  const topic = z.enum(Object.keys(TOPICS) as [string, ...string[]]);
  return {
    get_student_profile: tool({ description: 'Уровень, цель и пройденные уроки ученика', inputSchema: z.object({}), execute: async () => {
      const done = await db.select({ title: s.lessons.titleRu, level: s.lessons.level, best: s.lessonProgress.bestQuiz }).from(s.lessonProgress).innerJoin(s.lessons, eq(s.lessons.id, s.lessonProgress.lessonId)).where(eq(s.lessonProgress.userId, me.id)).orderBy(desc(s.lessonProgress.updatedAt)).limit(10);
      return { level: me.profile.level, goal: me.profile.goal, plan: ent.plan, lessons: done };
    } }),
    get_weak_topics: tool({ description: 'До 5 тем, где ученик чаще ошибается', inputSchema: z.object({}), execute: async () => (await weakTopics(me.id)).map((x) => ({ topic: x.topic, label: topicLabel(x.topic), wrong: x.wrong, total: Number(x.total) })) }),
    search_lessons: tool({ description: 'Ищет уроки по словам в названии или по уровню', inputSchema: z.object({ query: z.string().max(80).describe('слово из темы, по-русски или по-немецки'), level: z.enum(LEVELS).optional() }), execute: async ({ query, level }) => {
      const like = `%${query.replace(/[%_\\]/g, '')}%`;
      const rows = await db.select({ id: s.lessons.id, level: s.lessons.level, title: s.lessons.titleRu, titleDe: s.lessons.titleDe }).from(s.lessons).where(and(eq(s.lessons.status, 'published'), level ? eq(s.lessons.level, level) : undefined, sql`(${s.lessons.titleRu} ilike ${like} or ${s.lessons.titleDe} ilike ${like} or ${s.lessons.goals}::text ilike ${like})`)).orderBy(asc(s.lessons.level), asc(s.lessons.position)).limit(6);
      const mine = new Set((await db.select({ id: s.lessonUnlocks.lessonId }).from(s.lessonUnlocks).where(eq(s.lessonUnlocks.userId, me.id))).map((x) => x.id));
      return rows.map(({ id, ...r }) => ({ ...r, link: `/lessons/${id}`, open: ent.plan === 'pro' || mine.has(id) }));
    } }),
    get_exercises: tool({ description: 'Берёт от 1 до 5 готовых заданий по теме. Ответы показывай ученику только после его попытки', inputSchema: z.object({ topic, n: z.number().int().min(1).max(5) }), execute: async ({ topic, n }) => {
      const upTo = LEVELS.slice(0, LEVELS.indexOf(me.profile.level) + 1) as Level[];
      const rows = await db.select().from(s.exercises).where(and(eq(s.exercises.topic, topic), inArray(s.exercises.usage, ['practice', 'quiz', 'bank']), inArray(s.exercises.type, ['single_choice', 'gap_fill', 'translate']), inArray(s.exercises.level, upTo))).orderBy(sql`random()`).limit(n);
      return rows.map((e) => ({ question: e.prompt.q, options: e.prompt.options, answer: e.prompt.options?.[e.answer.index ?? 0] ?? e.answer.accept?.[0], rule: e.explanationRu }));
    } }),
    log_mistake: tool({ description: 'Записывает ошибку ученика в слабые темы', inputSchema: z.object({ topic }), execute: async ({ topic }) => { await recordTopic(me.id, topic, false); return { saved: true }; } }),
  };
}

export async function tutorReply(me: Me, ent: Entitlements, text: string, threadId?: string, lessonId?: string) {
  const thread = await ownThread(me.id, threadId, lessonId), id = await reserve(me.id, ent, 'chat');
  const [history, weak, [lesson]] = await Promise.all([threadMessages(thread.id), weakTopics(me.id), thread.lessonId ? db.select({ title: s.lessons.titleRu }).from(s.lessons).where(eq(s.lessons.id, thread.lessonId)) : Promise.resolve([])]);
  // Диалог для модели должен начинаться с реплики ученика.
  while (history[0]?.role === 'model') history.shift();
  await db.insert(s.chatMessages).values({ threadId: thread.id, role: 'user', content: text });
  const result = streamText({
    model: model(), reasoning: 'low', maxOutputTokens: 1500, maxRetries: 2, stopWhen: isStepCount(4), abortSignal: AbortSignal.timeout(45_000), tools: tutorTools(me, ent),
    instructions: tutorPrompt({ level: me.profile.level, goal: me.profile.goal, weak: weak.map((w) => topicLabel(w.topic)), lesson: lesson?.title }),
    messages: [...history.map((m) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), content: m.role === 'user' ? wrap(m.content) : m.content })), { role: 'user' as const, content: wrap(text) }],
    onError: () => {},
  });
  // Первый кусок ждём здесь: если модель недоступна, клиент получит обычную ошибку, а не пустой поток.
  const reader = toTextStream({ stream: result.stream }).getReader();
  let first: ReadableStreamReadResult<string>;
  try { first = await reader.read(); if (first.done || !first.value) { await result.finishReason; } } catch (err) { await settle(id, undefined); aiError(err); }
  if (first.done) { const u = await Promise.resolve(result.totalUsage).catch(() => undefined); await settle(id, u); throw new ApiError('ai_failed'); }
  let full = first.value;
  const finish = async () => {
    const usage = await Promise.resolve(result.totalUsage).catch(() => undefined);
    await settle(id, usage);
    if (full.trim()) await db.insert(s.chatMessages).values({ threadId: thread.id, role: 'model', content: full });
  };
  const stream = new ReadableStream<string>({
    start(c) { c.enqueue(full); },
    async pull(c) {
      try {
        const { done, value } = await reader.read();
        if (done) { await finish(); c.close(); return; }
        full += value; c.enqueue(value);
      } catch { await finish(); c.close(); }
    },
    async cancel() { await reader.cancel().catch(() => {}); await finish(); },
  });
  return createTextStreamResponse({ stream, headers: { 'X-Thread': thread.id } });
}
