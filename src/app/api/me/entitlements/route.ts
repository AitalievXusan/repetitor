import { route } from '@/server/http';
import { getEntitlements } from '@/server/entitlements';
import { apiMe } from '@/server/session';
export const GET = route(async () => getEntitlements((await apiMe()).id));
