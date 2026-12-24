'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { t } from '@/i18n';
import { Wordmark } from '../SiteHeader';
import { MinuteTabs, UsageProvider } from './Usage';

const n = t.app.nav;
const NAV = [['/dashboard', n.today], ['/levels', n.levels], ['/practice', n.practice], ['/skills', n.skills], ['/tutor', n.tutor], ['/progress', n.progress]] as const;
const HIT: Record<string, string> = { '/lessons': '/levels' };

export function Shell({ usage, name, children }: { usage: { used: number; limit: number | null }; name: string; children: React.ReactNode }) {
  const path = usePathname(), root = `/${path.split('/')[1]}`, cur = HIT[root] ?? root, at = NAV.findIndex(([h]) => h === cur);
  const type = (i: number) => (i === at ? [] : [at < 0 || i > at ? 'turn' : 'turn-back']);
  return (
    <UsageProvider initial={usage}>
      <div className="min-h-svh bg-grau-300 pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 h-16 bg-white" style={{ viewTransitionName: 'shell' }}>
          <a href="#main" className="btn btn-sm absolute left-2 top-2 -translate-y-20 focus:translate-y-0">{t.common.skipToContent}</a>
          <div className="wrap flex h-full items-center gap-5">
            <Wordmark href="/dashboard" />
            <nav aria-label={t.common.menu} className="ml-3 hidden h-full items-stretch lg:flex">
              {NAV.map(([href, label], i) => <Link key={href} href={href} transitionTypes={type(i)} aria-current={i === at ? 'page' : undefined} className={`flex items-center px-3.5 font-650 transition-colors ${i === at ? 'bg-black text-white' : 'hover:bg-gelb'}`}>{label}</Link>)}
            </nav>
            <div className="ml-auto flex h-full items-start gap-4"><div className="pt-3.5"><MinuteTabs /></div>
              <Link href="/settings" aria-label={n.settings} title={n.settings} className="disp mt-3 grid size-10 place-items-center bg-black text-lg text-white hover:bg-gelb hover:text-black">{(name.trim()[0] ?? 'R').toUpperCase()}</Link>
            </div>
          </div>
        </header>
        <main id="main" className="wrap py-8 sm:py-12">{children}</main>
        <nav aria-label={t.common.menu} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t-2 border-black bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" style={{ viewTransitionName: 'bottom-nav' }}>
          {NAV.slice(0, 5).map(([href, label], i) => <Link key={href} href={href} transitionTypes={type(i)} aria-current={i === at ? 'page' : undefined} className={`grid h-14 place-items-center text-[0.78rem] font-700 ${i === at ? 'bg-black text-white' : ''}`}>{label}</Link>)}
        </nav>
      </div>
    </UsageProvider>
  );
}
