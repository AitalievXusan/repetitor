import { createCheckout, portalUrl, setCancel, syncSubscription } from '@/server/billing';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, route } from '@/server/http';
import { apiMe } from '@/server/session';
type C = { params: Promise<{ action: string }> };
export const POST = route<C>(async (_req, { params }) => {
  const me = await apiMe();
  switch ((await params).action) {
    case 'checkout': return createCheckout(me);
    case 'portal': return portalUrl(me);
    case 'cancel': return setCancel(me, true);
    case 'resume': return setCancel(me, false);
    case 'sync': { const r = await syncSubscription(me); return { ...r, plan: (await getEntitlements(me.id)).plan }; }
    default: throw new ApiError('not_found');
  }
});
