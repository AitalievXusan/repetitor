import { z } from 'zod';
import { db, schema as s } from '@/db';
import { audit } from '@/server/admin';
import { json, route } from '@/server/http';
import { apiAdmin } from '@/server/session';
export const PATCH = route(async (req) => {
  const me = await apiAdmin(), { budget } = await json(req, z.object({ budget: z.number().min(0).max(1000) }));
  await db.insert(s.appSettings).values({ key: 'ai_daily_budget_usd', value: budget }).onConflictDoUpdate({ target: s.appSettings.key, set: { value: budget, updatedAt: new Date() } });
  await audit(me.id, 'set_ai_budget', '', { budget });
  return { ok: true };
});
