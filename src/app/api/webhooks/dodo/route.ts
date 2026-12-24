import { dodo, processOnce } from '@/server/billing';
export async function POST(req: Request) {
  const body = await req.text(), id = req.headers.get('webhook-id');
  if (!process.env.DODO_PAYMENTS_WEBHOOK_KEY || !process.env.DODO_PAYMENTS_API_KEY) return new Response('billing not configured', { status: 503 });
  let event;
  try { event = dodo().webhooks.unwrap(body, { headers: Object.fromEntries(req.headers) }); } catch { return new Response('invalid signature', { status: 400 }); }
  if (!id) return new Response('missing webhook-id', { status: 400 });
  try { await processOnce(id, event as unknown as Parameters<typeof processOnce>[1]); } catch (err) { console.error('webhook', err instanceof Error ? err.name : 'error'); return new Response('retry', { status: 500 }); }
  return new Response('ok');
}
