import type { Metadata } from 'next';
import { AdminNav } from '@/components/admin/Nav';
import { requireAdmin } from '@/server/session';
export const metadata: Metadata = { title: { default: 'Админка', template: '%s | Админка' }, robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) { await requireAdmin(); return <div className="min-h-svh bg-grau-100"><AdminNav /><main id="main" className="wrap grid grid-cols-[minmax(0,1fr)] gap-5 py-8">{children}</main></div>; }
