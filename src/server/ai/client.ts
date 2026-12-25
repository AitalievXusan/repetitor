import 'server-only';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { gateway, type LanguageModel } from 'ai';
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { db, schema as s } from '@/db';
import { AI_DAILY, type Entitlements } from '../entitlements';
import { aiRoute, geminiKey, geminiModel } from '../env';
import { ApiError } from '../http';

/** Цена Gemini 3.5 Flash-Lite за миллион токенов. */
const PRICE = { in: 0.3, out: 2.5 };
export const costOf = (input = 0, output = 0) => (input * PRICE.in + output * PRICE.out) / 1_000_000;

let override: LanguageModel | null = null;
/** Для тестов: подставная модель без сети. */
export const useModel = (m: LanguageModel | null) => { override = m; };

export function model(): LanguageModel {
  if (override) return override;
  const r = aiRoute();
  if (r === 'gemini') return createGoogleGenerativeAI({ apiKey: geminiKey(), baseURL: process.env.GEMINI_BASE_URL || undefined })(geminiModel());
  if (r === 'gateway') return gateway(`google/${geminiModel()}`);
  throw new ApiError('ai_not_configured');
}

export async function dailyBudget(): Promise<number> {
  const [row] = await db.select({ v: s.appSettings.value }).from(s.appSettings).where(eq(s.appSettings.key, 'ai_daily_budget_usd'));
  const n = Number(row?.v ?? process.env.AI_DAILY_BUDGET_USD ?? 5);
  return Number.isFinite(n) && n >= 0 ? n : 5;
}
export async function spentToday(): Promise<number> {
  const [r] = await db.select({ v: sql<string>`coalesce(sum(${s.aiUsage.costUsd}), 0)` }).from(s.aiUsage).where(sql`${s.aiUsage.createdAt} >= date_trunc('day', now())`);
  return Number(r.v);
}

export type Feature = 'chat' | 'explain' | 'translate' | 'schreiben' | 'sprechen' | 'voice';

/** Проверяет предохранители и занимает место в счётчике до обращения к модели. */
export async function reserve(userId: string, ent: Entitlements, feature: Feature): Promise<number> {
  if (!override && !aiRoute()) throw new ApiError('ai_not_configured');
  const [[minute], [day], budget, spent] = await Promise.all([
    db.select({ n: count() }).from(s.aiUsage).where(and(eq(s.aiUsage.userId, userId), gt(s.aiUsage.createdAt, sql`now() - interval '1 minute'`))),
    db.select({ n: count() }).from(s.aiUsage).innerJoin(s.profiles, eq(s.profiles.userId, s.aiUsage.userId)).where(and(eq(s.aiUsage.userId, userId), sql`(${s.aiUsage.createdAt} at time zone ${s.profiles.timezone})::date = (now() at time zone ${s.profiles.timezone})::date`)),
    dailyBudget(), spentToday(),
  ]);
  if (minute.n >= 10) throw new ApiError('rate_limited');
  if (day.n >= AI_DAILY[ent.plan]) throw new ApiError('ai_limit_reached');
  if (spent >= budget) throw new ApiError('ai_budget_exhausted');
  const [row] = await db.insert(s.aiUsage).values({ userId, feature, model: geminiModel(), inputTokens: 0, outputTokens: 0, costUsd: 0 }).returning({ id: s.aiUsage.id });
  return row.id;
}
export async function settle(id: number, usage: { inputTokens?: number; outputTokens?: number } | undefined) {
  const i = usage?.inputTokens ?? 0, o = usage?.outputTokens ?? 0;
  await db.update(s.aiUsage).set({ inputTokens: i, outputTokens: o, costUsd: costOf(i, o) }).where(eq(s.aiUsage.id, id));
}
/** Ошибки модели не должны раскрывать ключ или текст ученика. */
export function aiError(err: unknown): never {
  if (err instanceof ApiError) throw err;
  const e = err as { name?: string; statusCode?: number; message?: string };
  console.error('ai', e?.name, e?.statusCode ?? '', String(e?.message ?? '').slice(0, 160));
  if (e?.statusCode === 401 || e?.statusCode === 402 || e?.statusCode === 403 || e?.name === 'GatewayAuthenticationError') throw new ApiError('ai_not_configured');
  throw new ApiError('ai_failed');
}
