import Link from 'next/link';
import { t } from '@/i18n';
import { LEVELS, LEVEL_PAPER, posterSrc } from '@/lib/levels';

export function Levels() {
  return (
    <section id="levels" aria-labelledby="levels-title">
      <h2 id="levels-title" className="sr-only">{t.landing.levelsTitle}</h2>
      <ol className="lv">
        {LEVELS.map((l) => {
          const it = t.landing.levels[l], paper = LEVEL_PAPER[l];
          return (
            <li key={l}>
              <div className="wrap grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
                <div className="lv-card max-w-xl">
                  <h3>
                    <span className="disp inline-block px-[0.12em] pb-[0.06em] pt-[0.1em] text-[clamp(4.5rem,11vw,10rem)]" style={{ background: paper.bg, color: paper.fg, fontStretch: '125%' }}>{l}</span>
                    <span className="mt-5 block text-[clamp(1.5rem,2.6vw,2.25rem)] font-800 leading-[1.12]">{it.title}</span>
                  </h3>
                  <p className="mt-3 max-w-[46ch] text-lg">{it.text}</p>
                  <Link href={`/register?level=${l}`} className="btn btn-paper mt-6" transitionTypes={['turn']}>{t.landing.levelCta(l)}</Link>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="lv-poster mx-auto w-full max-w-sm" src={posterSrc(l)} alt={t.landing.poster(l)} width={800} height={1131} loading="lazy" />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
