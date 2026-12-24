import { getEntitlements } from '@/server/entitlements';
import { route } from '@/server/http';
import { unlockLesson } from '@/server/learning';
import { apiMe } from '@/server/session';
type C = { params: Promise<{ id: string }> };
export const POST = route<C>(async (_req, { params }) => {
  const me = await apiMe(), ent = await getEntitlements(me.id), { id } = await params;
  if (ent.plan === 'free') await unlockLesson(me.id, id);
  return { ok: true };
});
