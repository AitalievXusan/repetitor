import 'server-only';
import { createHash } from 'node:crypto';

const e = process.env;
export const siteUrl = () => e.BETTER_AUTH_URL ?? (e.VERCEL_PROJECT_PRODUCTION_URL && e.VERCEL_ENV === 'production' ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : e.VERCEL_URL ? `https://${e.VERCEL_URL}` : 'http://localhost:3000');

/** Свой секрет задавать не обязательно: без него он выводится из строки подключения к базе. */
export function authSecret() {
  if (e.BETTER_AUTH_SECRET) return e.BETTER_AUTH_SECRET;
  if (!e.DATABASE_URL) return 'build-time-placeholder-not-used-at-runtime';
  return createHash('sha256').update(`repetitor-auth:${e.DATABASE_URL}`).digest('hex');
}

export type DodoEnv = 'test_mode' | 'live_mode';
export const dodoEnv = (): DodoEnv => (e.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode');
export const dodoReady = () => !!(e.DODO_PAYMENTS_API_KEY && e.DODO_PRO_PRODUCT_ID);

export const geminiKey = () => e.GEMINI_API_KEY || e.GOOGLE_GENERATIVE_AI_API_KEY || '';
export const geminiModel = () => e.GEMINI_MODEL || 'gemini-3.5-flash-lite';
/** На Vercel без ключа Gemini пробуем AI Gateway: он авторизует сам деплой. */
export const aiRoute = (): 'gemini' | 'gateway' | null => (geminiKey() ? 'gemini' : e.VERCEL && e.AI_GATEWAY !== 'off' ? 'gateway' : null);

export const emailReady = () => !!e.RESEND_API_KEY;
export const googleReady = () => !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);

/** Реальные платежи включаются только двумя переменными сразу. */
export function assertPaymentsMode() {
  if (dodoEnv() === 'live_mode' && e.ALLOW_LIVE_PAYMENTS !== 'true') throw new Error('DODO_PAYMENTS_ENVIRONMENT=live_mode требует ALLOW_LIVE_PAYMENTS=true');
}
