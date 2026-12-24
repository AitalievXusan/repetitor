import { route } from '@/server/http';
import { getEntitlements } from '@/server/entitlements';
import { apiMe } from '@/server/session';
import { heartbeat } from '@/server/usage';
export const POST = route(async () => {
  const me = await apiMe(), ent = await getEntitlements(me.id);
  // Время сверх лимита Free не копится: после десяти минут счётчик стоит.
  if (ent.seconds.limit !== null && ent.seconds.used >= ent.seconds.limit) return { used: ent.seconds.limit, limit: ent.seconds.limit };
  return { used: Math.round(await heartbeat(me.id)), limit: ent.seconds.limit };
});
