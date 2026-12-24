import { t } from '@/i18n';

export class ClientError extends Error { constructor(public code: string, message: string) { super(message); } }
type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

export async function raw(path: string, { method = 'POST', body, signal }: Opts = {}): Promise<Response> {
  let res: Response;
  const form = body instanceof FormData;
  try { res = await fetch(path, { method, signal, headers: body !== undefined && !form ? { 'Content-Type': 'application/json' } : undefined, body: body === undefined ? undefined : form ? body : JSON.stringify(body) }); }
  catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ClientError('network', t.errors.network); }
  if (!res.ok) {
    const e = (await res.json().catch(() => null))?.error;
    if (e?.code === 'daily_limit_reached') window.dispatchEvent(new Event('daily-limit'));
    throw new ClientError(e?.code ?? 'internal', e?.message ?? t.errors.internal);
  }
  return res;
}
export const api = async <T,>(path: string, o?: Opts) => (await raw(path, o)).json() as Promise<T>;

/** Учебные запросы: если занятие стояло на паузе, отмечаемся и повторяем один раз. */
export async function learnRaw(path: string, o?: Opts) {
  try { return await raw(path, o); } catch (e) {
    if (!(e instanceof ClientError) || e.code !== 'session_expired') throw e;
    await raw('/api/learning/heartbeat');
    return raw(path, o);
  }
}
export const learn = async <T,>(path: string, o?: Opts) => (await learnRaw(path, o)).json() as Promise<T>;
export const messageOf = (e: unknown) => (e instanceof ClientError ? e.message : t.errors.internal);
