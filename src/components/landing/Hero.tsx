import { Sheet } from './Sheet';
import { Tear } from './Tear';
import { placements, type Format } from './wall';

const near: Record<Format, (s: number, y: number) => boolean> = {
  landscape: (s, y) => Math.abs(s) < 2.3 && y > -1.8,
  portrait: (s) => Math.abs(s) < 1.1,
};

export function Hero() {
  return (
    <section className="hero" aria-label="Repetitor">
      {(['landscape', 'portrait'] as const).map((f) => (
        <div key={f} className={f === 'landscape' ? 'p-land' : 'p-port'}>
          <div className="hero-wall" aria-hidden="true">
            {placements(f).filter((p) => near[f](p.s, p.y)).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element -- афиши уже сжаты и служат текстурами сцены
              <img key={`${p.id}${p.s}`} src={`/posters/${p.id}.webp`} alt="" width={800} height={1131} loading="lazy" decoding="async"
                style={{ '--s': p.s.toFixed(4), '--y': p.y.toFixed(4), '--w': p.w, '--h': p.h.toFixed(4), '--r': p.r.toFixed(4) } as React.CSSProperties} />
            ))}
          </div>
          <Tear><Sheet format={f} heading={f === 'landscape'} /></Tear>
        </div>
      ))}
    </section>
  );
}
