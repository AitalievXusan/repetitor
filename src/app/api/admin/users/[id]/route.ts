import { z } from 'zod';
import { userAction } from '@/server/admin';
import { json, route } from '@/server/http';
import { apiAdmin } from '@/server/session';
const Body = z.object({ action: z.enum(['grant', 'revoke', 'reset_minutes', 'reset_lessons', 'block', 'unblock', 'make_admin', 'remove_admin']), days: z.number().int().min(1).max(730).optional(), reason: z.string().max(200).optional() });
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => { const me = await apiAdmin(), b = await json(req, Body); await userAction(me, (await params).id, b.action, b.days, b.reason); return { ok: true }; });
