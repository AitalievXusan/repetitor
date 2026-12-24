import type { Metadata } from 'next';
import { RegisterForm } from '@/components/AuthForms';
import { AuthPage } from '@/components/AuthPage';
import { t } from '@/i18n';
import { parseLevel } from '@/lib/levels';
import { googleReady } from '@/server/env';
export const metadata: Metadata = { title: t.common.register };
export default async function Page({ searchParams }: { searchParams: Promise<{ level?: string; test?: string }> }) {
  const q = await searchParams, level = parseLevel(q.level), next = `/onboarding${q.test ? '?test=1' : level ? `?level=${level.toLowerCase()}` : ''}`;
  return <AuthPage title={t.auth.register.title} level={level ?? 'A0'}><RegisterForm google={googleReady()} next={next} /></AuthPage>;
}
