import Link from 'next/link';
import { t } from '@/i18n';

export function Wordmark({ href = '/' }: { href?: string }) {
  return <Link href={href} className="disp text-[1.625rem] leading-none tracking-normal" style={{ fontStretch: '92%' }} translate="no">{t.common.brand}</Link>;
}

export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  const n = t.landing.nav;
  return (
    <header className="sticky top-0 z-30 h-16 bg-white" style={{ viewTransitionName: 'site-header' }}>
      <a href="#main" className="btn btn-sm absolute left-2 top-2 -translate-y-20 focus:translate-y-0">{t.common.skipToContent}</a>
      <div className="wrap flex h-full items-center gap-6">
        <Wordmark />
        <nav className="ml-6 hidden gap-6 font-600 md:flex" aria-label={t.common.menu}>
          <Link className="link no-underline" href="/#levels">{n.levels}</Link>
          <Link className="link no-underline" href="/#how">{n.how}</Link>
          <Link className="link no-underline" href="/pricing">{n.pricing}</Link>
          <Link className="link no-underline" href="/#faq">{n.faq}</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-5">
          {signedIn ? <Link href="/dashboard" className="btn btn-sm" transitionTypes={['turn']}>{t.common.toLessons}</Link> : (
            <>
              <Link href="/login" className="link px-2 py-2 font-600 no-underline" transitionTypes={['turn']}>{t.common.login}</Link>
              <Link href="/register" className="btn btn-sm hidden xs:inline-flex" transitionTypes={['turn']}>{t.common.startFree}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const f = t.landing.footer;
  return (
    <footer className="bg-black text-white">
      <div className="wrap flex flex-wrap items-baseline gap-x-8 gap-y-4 py-10">
        <span className="disp text-3xl" style={{ fontStretch: '92%' }}>{t.common.brand}</span>
        <span>{f.text}</span>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 sm:ml-auto">
          <Link className="underline underline-offset-4 hover:text-gelb" href="/terms">{f.terms}</Link>
          <Link className="underline underline-offset-4 hover:text-gelb" href="/privacy">{f.privacy}</Link>
          <Link className="underline underline-offset-4 hover:text-gelb" href="/refunds">{f.refunds}</Link>
        </nav>
      </div>
    </footer>
  );
}
