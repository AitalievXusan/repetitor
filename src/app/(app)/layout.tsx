import { Shell } from '@/components/app/Shell';
import { getEntitlements } from '@/server/entitlements';
import { requireMe } from '@/server/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe(), ent = await getEntitlements(me.id);
  return <Shell usage={ent.seconds} name={me.name}>{children}</Shell>;
}
