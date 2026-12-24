import { redirect } from 'next/navigation';
import { getMe } from '@/server/session';
export default async function AuthLayout({ children }: { children: React.ReactNode }) { if (await getMe()) redirect('/dashboard'); return children; }
