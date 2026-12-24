import { z } from 'zod';
import { json, route } from '@/server/http';
import { placementNext } from '@/server/learning';
import { apiMe } from '@/server/session';
/** Без runId начинает тест, с runId подводит итог блока и выдаёт следующий. */
export const POST = route(async (req) => { const me = await apiMe(), { runId } = await json(req, z.object({ runId: z.uuid().optional() })); return placementNext(me.id, runId); });
