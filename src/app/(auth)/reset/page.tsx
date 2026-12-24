import type { Metadata } from 'next';
import { ResetForm } from '@/components/AuthForms';
import { AuthPage } from '@/components/AuthPage';
import { t } from '@/i18n';
export const metadata: Metadata = { title: t.auth.forgot.title, referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <AuthPage title={t.auth.forgot.title} level="B2"><ResetForm token={(await searchParams).token ?? ''} /></AuthPage>; }
