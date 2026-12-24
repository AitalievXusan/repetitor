'use client';
import { t } from '@/i18n';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { return <main className="grid min-h-svh place-content-center gap-6 bg-orange p-8"><h1 className="h1">{t.app.error.title}</h1><p className="max-w-[44ch] text-xl font-600">{t.app.error.text}</p><button className="btn btn-lg justify-self-start" onClick={reset}>{t.common.retry}</button></main>; }
