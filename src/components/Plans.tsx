import Link from 'next/link';
import { count, t } from '@/i18n';
import { Fill } from './Fill';

/** Free: объявление с хвостиками. Pro: афиша целиком. */
export function Plans({ lessons, planned, proAction, demo, title = 'h2' }: { lessons: number; planned: number; proAction?: React.ReactNode; demo?: React.ReactNode; title?: 'h1' | 'h2' }) {
  const p = t.pricing;
  return (
    <section id="pricing" className="relative z-1 bg-grau-300 py-24">
      <div className="wrap">
        <div className="max-w-4xl"><Fill as={title} lines={[p.title]} fit={[[13.5, 80]]} /></div>
        <div className="mt-12 grid items-start gap-6 lg:grid-cols-[1fr_1.25fr]">
          <div className="reveal">
            <div className="cq bg-white px-6 pb-8 pt-7 sm:px-9">
              <h3 className="flex items-baseline justify-between"><span className="disp text-5xl">{p.free.name}</span><span className="disp num text-5xl">{p.free.price}</span></h3>
              <ul className="mt-7 grid gap-2.5 text-lg">{p.free.items.map((x) => <li key={x}>{x}</li>)}</ul>
              <p className="mt-4 text-grau-500">{p.free.no}</p>
              <Link href="/register" className="btn btn-paper mt-7 w-full" transitionTypes={['turn']}>{p.free.cta}</Link>
            </div>
            <div className="grid h-20 grid-cols-5" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <span key={n} className="grid place-items-center border-t-2 border-dashed border-black/40 bg-white text-sm font-700 [&+span]:border-l-2 [&+span]:border-dashed">{n}</span>)}</div>
          </div>
          <div className="reveal bg-gelb px-6 pb-9 pt-7 sm:px-10">
            <h3 className="cq"><span className="disp fill" style={{ fontSize: '46cqw', fontStretch: '134%' }}>{p.pro.name}</span></h3>
            <p className="mt-[7%] flex items-baseline gap-3"><span className="disp num text-6xl">{p.pro.price}</span><span className="text-xl font-650">{p.pro.per}</span></p>
            <ul className="mt-6 grid gap-2.5 text-lg font-550">{p.pro.items.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-4">{p.pro.no}</p>
            <div className="mt-7">{proAction ?? <Link href="/pricing" className="btn btn-lg w-full">{p.pro.cta}</Link>}</div>
            {demo}
          </div>
        </div>
        {lessons > 0 && lessons < planned && <p className="mt-6 max-w-[70ch]">{p.published(count(lessons, t.common.lessonForms), planned)}</p>}
      </div>
    </section>
  );
}
