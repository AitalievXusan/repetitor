'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from '../SiteHeader';
const NAV = [['/admin', 'Обзор'], ['/admin/users', 'Ученики'], ['/admin/lessons', 'Уроки'], ['/admin/ai', 'AI'], ['/admin/billing', 'Оплата'], ['/admin/audit', 'Журнал']] as const;
export function AdminNav() {
  const p = usePathname();
  return (
    <header className="sticky top-0 z-30 bg-black text-white" style={{ viewTransitionName: 'shell' }}>
      <div className="wrap flex flex-wrap items-center gap-x-6"><span className="py-4"><Wordmark href="/admin" /></span>
        <nav aria-label="Админка" className="-mx-4 order-last flex basis-[calc(100%+2rem)] overflow-x-auto [scrollbar-width:none] md:order-none md:mx-0 md:basis-auto">{NAV.map(([h, l]) => { const on = h === '/admin' ? p === h : p.startsWith(h); return <Link key={h} href={h} aria-current={on ? 'page' : undefined} className={`shrink-0 px-4 py-4 font-650 transition-colors ${on ? 'bg-gelb text-black' : 'hover:bg-grau-700'}`}>{l}</Link>; })}</nav>
        <Link href="/dashboard" className="ml-auto py-4 underline underline-offset-4 hover:text-gelb">В кабинет</Link>
      </div>
    </header>
  );
}
