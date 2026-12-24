import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ClaimForm } from '@/components/admin/Forms';
import { Wordmark } from '@/components/SiteHeader';
import { requireMe } from '@/server/session';
export const metadata: Metadata = { title: 'Вход владельца', robots: { index: false } };
export default async function Page() {
  if ((await requireMe({ onboarded: false })).profile.role === 'admin') redirect('/admin');
  return <main className="min-h-svh bg-gelb"><div className="wrap py-6"><Wordmark /></div><div className="wrap grid gap-6 py-12"><h1 className="h1">Это ваш сайт?</h1><p className="max-w-[52ch] text-xl">Введите код владельца. Он появляется в журнале последней сборки на Vercel (Deployments, Build Logs) и работает один раз. Если администратор уже есть, попросите его выдать вам права.</p><ClaimForm /></div></main>;
}
