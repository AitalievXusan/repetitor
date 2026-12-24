import 'server-only';
import { generateText, Output } from 'ai';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, schema as s } from '@/db';
import type { Correction, Feedback } from '@/lib/feedback';
import { TOPICS } from '@/lib/topics';
import type { Level } from '@/lib/levels';
import type { Entitlements } from '../entitlements';
import { ApiError } from '../http';
import { recordTopic } from '../learning';
import { aiError, model, reserve, settle } from './client';
import { explainPrompt, schreibenPrompt, sprechenPrompt, translatePrompt, voicePrompt, wrap } from './prompts';

const topic = z.enum(Object.keys(TOPICS) as [string, ...string[]]);
const mark = z.number().int().min(0).max(25);
const correction = z.object({ original: z.string(), corrected: z.string(), topic, explanation_ru: z.string() });
const Schreiben = z.object({ criteria: z.object({ task: mark, coherence: mark, vocabulary: mark, grammar: mark }), corrections: z.array(correction).max(12), improved_text: z.string(), summary_ru: z.string() });
const Sprechen = z.object({ heard: z.boolean(), transcript: z.string(), criteria: z.object({ task: mark, fluency: mark, vocabulary: mark, grammar: mark }), corrections: z.array(correction).max(12), pronunciation_notes_ru: z.array(z.string()).max(3), summary_ru: z.string() });
const Voice = z.object({ heard: z.boolean(), transcript: z.string(), reply_de: z.string(), reply_ru: z.string(), note_ru: z.string() });
export type VoiceReply = z.infer<typeof Voice>;

const squash = (x: string) => x.replace(/\s+/g, ' ').trim().toLowerCase();
/** Исправление, которого нет в тексте ученика, модель выдумала. */
export const keepReal = (list: z.infer<typeof correction>[], text: string): Correction[] =>
  list.filter((c) => c.original.trim() && squash(text).includes(squash(c.original)) && squash(c.original) !== squash(c.corrected)).map((c) => ({ original: c.original.trim(), corrected: c.corrected.trim(), topic: c.topic, explanation: c.explanation_ru }));

export const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/m4a', 'audio/mp3', 'audio/wav', 'audio/aac', 'audio/flac'];
export function audioType(raw: string) {
  const type = raw.split(';')[0].trim().toLowerCase();
  return ({ 'audio/mp4': 'audio/m4a', 'audio/x-m4a': 'audio/m4a', 'audio/mpeg': 'audio/mp3', 'video/webm': 'audio/webm', 'video/mp4': 'audio/m4a' } as Record<string, string>)[type] ?? type;
}
export async function readAudio(form: FormData) {
  const f = form.get('audio');
  if (!(f instanceof Blob) || f.size < 800 || f.size > 4 * 1024 * 1024) throw new ApiError('invalid_input', 'Запись пустая или слишком длинная. Запишите ещё раз, до 2 минут.');
  const mediaType = audioType(f.type);
  if (!AUDIO_TYPES.includes(mediaType)) throw new ApiError('invalid_input', 'Браузер записал звук в неподдерживаемом формате.');
  return { data: new Uint8Array(await f.arrayBuffer()), mediaType };
}

async function ask<T>(opts: { id: number; system: string; schema: z.ZodType<T>; effort: 'minimal' | 'low' | 'medium'; text?: string; audio?: { data: Uint8Array; mediaType: string } }): Promise<T> {
  const content = [...(opts.audio ? [{ type: 'file' as const, data: opts.audio.data, mediaType: opts.audio.mediaType }] : []), { type: 'text' as const, text: opts.text ?? 'Проверь запись.' }];
  let used = { inputTokens: 0, outputTokens: 0 };
  // Одна повторная попытка, если ответ не прошёл схему.
  for (let i = 0; ; i++) {
    try {
      const r = await generateText({ model: model(), instructions: opts.system, messages: [{ role: 'user', content }], reasoning: opts.effort, output: Output.object({ schema: opts.schema }), maxRetries: 2, abortSignal: AbortSignal.timeout(45_000) });
      used = { inputTokens: used.inputTokens + (r.usage.inputTokens ?? 0), outputTokens: used.outputTokens + (r.usage.outputTokens ?? 0) };
      const out = r.output;
      await settle(opts.id, used);
      return out;
    } catch (err) {
      const e = err as { name?: string; usage?: { inputTokens?: number; outputTokens?: number } };
      used = { inputTokens: used.inputTokens + (e.usage?.inputTokens ?? 0), outputTokens: used.outputTokens + (e.usage?.outputTokens ?? 0) };
      if (i === 0 && /NoObject|NoOutput|TypeValidation|JSONParse/.test(e.name ?? '')) continue;
      await settle(opts.id, used);
      aiError(err);
    }
  }
}

async function taskOf(blockId: string, skill: 'schreiben' | 'sprechen') {
  const [b] = await db.select({ content: s.skillBlocks.content, skill: s.skillBlocks.skill, level: s.lessons.level }).from(s.skillBlocks).innerJoin(s.lessons, eq(s.lessons.id, s.skillBlocks.lessonId)).where(eq(s.skillBlocks.id, blockId));
  if (!b || b.skill !== skill) throw new ApiError('not_found');
  return b;
}
async function save(userId: string, blockId: string, skill: 'schreiben' | 'sprechen', text: string, fb: Feedback) {
  await db.insert(s.submissions).values({ userId, blockId, skill, text, feedback: fb, score: fb.score });
  for (const t of new Set(fb.corrections.map((c) => c.topic))) await recordTopic(userId, t, false);
}
const LABEL: Record<string, string> = { task: 'Задание', coherence: 'Связность', fluency: 'Беглость', vocabulary: 'Слова', grammar: 'Грамматика' };
const sum = (c: Record<string, number>) => ({ criteria: Object.entries(c).map(([key, points]) => ({ key, label: LABEL[key], points })), score: Object.values(c).reduce((a, b) => a + b, 0) });

export async function checkSchreiben(userId: string, ent: Entitlements, blockId: string, text: string): Promise<Feedback> {
  if (!ent.skills) throw new ApiError('pro_required');
  const b = await taskOf(blockId, 'schreiben'), id = await reserve(userId, ent, 'schreiben');
  const r = await ask({ id, system: schreibenPrompt(b.level as Level, b.content.task ?? b.content.title, b.content.words), schema: Schreiben, effort: 'medium', text: wrap(text) });
  const fb: Feedback = { ...sum(r.criteria), corrections: keepReal(r.corrections, text), improved: r.improved_text, summary: r.summary_ru, text };
  await save(userId, blockId, 'schreiben', text, fb);
  return fb;
}
export async function checkSprechen(userId: string, ent: Entitlements, blockId: string, audio: { data: Uint8Array; mediaType: string }): Promise<Feedback> {
  if (!ent.skills) throw new ApiError('pro_required');
  const b = await taskOf(blockId, 'sprechen'), id = await reserve(userId, ent, 'sprechen');
  const r = await ask({ id, system: sprechenPrompt(b.level as Level, b.content.task ?? b.content.title), schema: Sprechen, effort: 'low', audio });
  if (!r.heard || r.transcript.trim().split(/\s+/).length < 2) throw new ApiError('invalid_input', 'Мы не услышали немецкую речь. Проверьте микрофон и запишите ещё раз.');
  const fb: Feedback = { ...sum(r.criteria), corrections: keepReal(r.corrections, r.transcript), notes: r.pronunciation_notes_ru, summary: r.summary_ru, text: r.transcript };
  await save(userId, blockId, 'sprechen', r.transcript, fb);
  return fb;
}
export async function voiceTurn(userId: string, ent: Entitlements, level: Level, audio: { data: Uint8Array; mediaType: string }, history: string): Promise<VoiceReply> {
  if (!ent.voice) throw new ApiError('pro_required');
  const id = await reserve(userId, ent, 'voice');
  const r = await ask({ id, system: voicePrompt(level), schema: Voice, effort: 'low', audio, text: history ? `Разговор до этого:\n${history}\n\nОтветь на запись.` : 'Ответь на запись.' });
  if (!r.heard || !r.transcript.trim()) throw new ApiError('invalid_input', 'Мы ничего не услышали. Проверьте микрофон и скажите ещё раз.');
  return r;
}
export async function explain(userId: string, ent: Entitlements, q: { task: string; answer: string; solution: string; rule: string }) {
  const id = await reserve(userId, ent, 'explain');
  try {
    const r = await generateText({ model: model(), instructions: explainPrompt, prompt: `Задание: ${q.task}\nПравильно: ${q.solution}\nПравило из урока: ${q.rule}\nОтвет ученика:\n${wrap(q.answer)}`, reasoning: 'minimal', maxOutputTokens: 600, maxRetries: 2, abortSignal: AbortSignal.timeout(30_000) });
    await settle(id, r.usage);
    return r.text;
  } catch (err) { aiError(err); }
}
/** Если перевод не совпал с эталоном, его смотрит модель. Без AI остаётся ответ по ключу. */
export async function checkTranslation(userId: string, ent: Entitlements, source: string, accept: string[], text: string) {
  try {
    const id = await reserve(userId, ent, 'translate');
    return await ask({ id, system: translatePrompt, schema: z.object({ ok: z.boolean(), note_ru: z.string() }), effort: 'minimal', text: `Фраза: ${source}\nЭталоны: ${accept.join(' | ')}\n${wrap(text)}` });
  } catch { return null; }
}
