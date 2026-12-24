import { z } from 'zod';
import { claimAdmin } from '@/server/admin';
import { json, route } from '@/server/http';
import { apiMe } from '@/server/session';
export const POST = route(async (req) => { const me = await apiMe(), { code } = await json(req, z.object({ code: z.string().min(4).max(40) })); await claimAdmin(me, code); return { ok: true }; });
