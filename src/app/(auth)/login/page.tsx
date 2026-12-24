import type { Metadata } from 'next';
import { LoginForm } from '@/components/AuthForms';
import { AuthPage } from '@/components/AuthPage';
import { t } from '@/i18n';
import { emailReady, googleReady } from '@/server/env';
export const metadata: Metadata = { title: t.auth.login.title };
export default function Page() { return <AuthPage title={t.auth.login.title} level="B1"><LoginForm google={googleReady()} email={emailReady()} /></AuthPage>; }
