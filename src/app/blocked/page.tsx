import { Exit } from '@/components/app/Settings';
import { t } from '@/i18n';
export default function Page() { return <main className="grid min-h-svh place-content-center gap-6 bg-white p-6"><h1 className="h1">{t.app.blocked.title}</h1><p className="max-w-[46ch] text-xl">{t.app.blocked.text}</p><Exit /></main>; }
