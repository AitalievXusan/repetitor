import Image from 'next/image';
import { posterSrc, type Level } from '@/lib/levels';
import { PageTurn } from './PageTurn';
import { Wordmark } from './SiteHeader';
/** Слева тумба с афишей, справа форма. */
export function AuthPage({ title, level = 'A0', children }: { title: string; level?: Level; children: React.ReactNode }) {
  return (
    <PageTurn>
      <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
        <div className="relative hidden overflow-hidden bg-grau-300 lg:block"><Image src={posterSrc(level)} alt="" width={900} height={1260} priority sizes="50vw" className="absolute left-1/2 top-1/2 h-[86vh] w-auto max-w-none -translate-x-1/2 -translate-y-1/2" /></div>
        <main id="main" className="flex flex-col bg-white px-[clamp(1.25rem,6vw,5rem)] py-8"><Wordmark /><div className="my-auto w-full max-w-md py-12"><h1 className="h1 mb-9">{title}</h1>{children}</div></main>
      </div>
    </PageTurn>
  );
}
