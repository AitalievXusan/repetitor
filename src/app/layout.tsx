import type { Metadata, Viewport } from 'next';
import './globals.css';
import { t } from '@/i18n';

const base = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: t.landing.meta.title, template: '%s | Repetitor' },
  description: t.landing.meta.description,
  openGraph: { type: 'website', locale: 'ru_RU', siteName: 'Repetitor', images: ['/og.png'] },
};
export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru">
      <head>
        {['flex-latin', 'flex-cyrillic', 'commissioner-cyrillic'].map((f) => (
          <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body>{children}</body>
    </html>
  );
}
