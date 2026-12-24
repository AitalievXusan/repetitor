import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Onboarding } from '@/components/Onboarding';
import { PageTurn } from '@/components/PageTurn';
import { Wordmark } from '@/components/SiteHeader';
import { parseLevel } from '@/lib/levels';
import { requireMe } from '@/server/session';
export const metadata: Metadata = { title: 'Знакомство' };
export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string; test?: string }> }) {
  const me = await requireMe({ onboarded: false }), q = await searchParams;
  if (me.profile.onboardedAt) redirect('/dashboard');
  return <PageTurn><div className="min-h-svh bg-white"><div className="wrap flex h-16 items-center"><Wordmark /></div><main id="main" className="wrap max-w-5xl py-10"><Onboarding needAdult={!me.profile.adultConfirmedAt} level={parseLevel(q.level) ?? undefined} test={!!q.test} /></main></div></PageTurn>;
}
