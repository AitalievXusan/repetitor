import Link from 'next/link';
import { Fill } from '@/components/Fill';
import { t } from '@/i18n';

export function TutorDemo() {
  const c = t.landing.tutor;
  return (
    <section id="how" className="relative z-1 bg-white py-24 sm:py-32">
      <div className="wrap grid items-start gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
        <div className="lg:sticky lg:top-28">
          <Fill lines={c.lines} fit={[[17, 50.5], [17, 62.5, 3]]} />
          <p className="mt-8 max-w-[44ch] text-xl">{c.text}</p>
        </div>
        <figure>
          <figcaption className="mb-4 text-grau-500">{c.label}</figcaption>
          <div className="grid gap-3 text-lg">
            {c.chat.map((m, i) => (
              <p key={i} className={`reveal max-w-[34ch] px-5 py-3.5 ${m.who === 'me' ? 'justify-self-end bg-black text-white' : 'bg-grau-50'}`}>
                {'ru' in m && <span>{m.ru} </span>}{'de' in m && <span lang="de" className={m.who === 'ai' ? 'font-750' : ''}>{m.de} </span>}{'after' in m && <span>{m.after}</span>}
              </p>
            ))}
          </div>
        </figure>
      </div>
    </section>
  );
}

export function Faq() {
  const c = t.landing;
  return (
    <section id="faq" className="relative z-1 bg-white py-24">
      <div className="wrap">
        <Fill lines={c.faqLines} fit={[[12.5, 66.5]]} />
        <dl className="mt-14 grid gap-x-16 gap-y-10 md:grid-cols-2">
          {c.faq.map(([q, a]) => <div key={q}><dt className="text-xl font-800 leading-snug">{q}</dt><dd className="mt-2 max-w-[56ch] text-[1.0625rem]">{a}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}

export function Final() {
  const c = t.landing.final;
  return (
    <section className="relative z-1 overflow-hidden bg-gelb pt-20 sm:pt-28">
      <div className="sun" aria-hidden="true" />
      <div className="wrap relative pb-28 sm:pb-40">
        <Fill lines={c.lines} fit={[[17, 79], [22, 76.5, 2], [15, 69.7, 2.4]]} />
        <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-6">
          <Link href="/register" className="btn btn-lg" transitionTypes={['turn']}>{t.common.startFree}</Link>
          <p className="max-w-[48ch] text-lg font-550">{c.text}</p>
        </div>
      </div>
    </section>
  );
}
