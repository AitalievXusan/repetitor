import { Success } from '@/components/app/Success';
import { getEntitlements } from '@/server/entitlements';
import { requireMe } from '@/server/session';
export default async function Page() { const me = await requireMe(); return <Success pro={(await getEntitlements(me.id)).plan === 'pro'} />; }
