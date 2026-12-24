import { parseLevel } from '@/lib/levels';
import { getEntitlements } from '@/server/entitlements';
import { route } from '@/server/http';
import { lessonCards } from '@/server/learning';
import { apiMe } from '@/server/session';
export const GET = route(async (req) => { const me = await apiMe(); return { lessons: await lessonCards(me.id, await getEntitlements(me.id), parseLevel(new URL(req.url).searchParams.get('level')) ?? undefined) }; });
