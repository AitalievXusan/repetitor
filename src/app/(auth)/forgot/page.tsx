import type { Metadata } from 'next';
import { ForgotForm } from '@/components/AuthForms';
import { AuthPage } from '@/components/AuthPage';
import { t } from '@/i18n';
import { emailReady } from '@/server/env';
export const metadata: Metadata = { title: t.auth.forgot.title };
export default function Page() { return <AuthPage title={t.auth.forgot.title} level="B2"><ForgotForm email={emailReady()} /></AuthPage>; }
