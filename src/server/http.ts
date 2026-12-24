import 'server-only';
import { ZodError, type ZodType } from 'zod';
import { t } from '@/i18n';

const STATUS = {
  unauthenticated: 401, blocked: 403, forbidden: 403, pro_required: 403, free_lessons_exhausted: 403, lesson_locked: 403, email_not_verified: 403,
  not_found: 404, already_subscribed: 409, session_expired: 409, invalid_input: 422, daily_limit_reached: 429, rate_limited: 429, ai_limit_reached: 429,
  ai_failed: 502, ai_not_configured: 503, ai_budget_exhausted: 503, billing_not_configured: 503, internal: 500,
} as const;
export type ErrorCode = keyof typeof STATUS;

export class ApiError extends Error {
  constructor(public code: ErrorCode, message?: string) { super(message ?? t.errors[code]); }
}
const body = (code: ErrorCode, message: string) => Response.json({ error: { code, message } }, { status: STATUS[code] });

/** Обёртка обработчиков: единый формат ошибок, никаких внутренних деталей наружу. */
export function route<C>(fn: (req: Request, ctx: C) => Promise<Response | object>) {
  return async (req: Request, ctx: C) => {
    try {
      const out = await fn(req, ctx);
      return out instanceof Response ? out : Response.json(out);
    } catch (err) {
      if (err instanceof ApiError) return body(err.code, err.message);
      if (err instanceof ZodError || err instanceof SyntaxError) return body('invalid_input', t.errors.invalid_input);
      console.error(new URL(req.url).pathname, err instanceof Error ? `${err.name}: ${err.message}` : err);
      return body('internal', t.errors.internal);
    }
  };
}
export async function json<T>(req: Request, schema: ZodType<T>): Promise<T> { return schema.parse(await req.json()); }
