import Link from 'next/link';
import { t } from '@/i18n';
import type { Format } from './wall';

/** Ширина букв подобрана так, чтобы строка занимала лист от края до края. */
const LINES: Record<Format, { size: number; stretch: number }[]> = {
  landscape: [{ size: 16.5, stretch: 98.5 }, { size: 13, stretch: 70 }, { size: 13, stretch: 112.2 }],
  portrait: [{ size: 19, stretch: 54.7 }, { size: 14, stretch: 45.7 }, { size: 16, stretch: 50.7 }],
};
/** Пять хвостиков из десяти уже оторвали: осталось ровно пять бесплатных уроков. */
const TORN = new Set([1, 2, 5, 7, 8]);

export function Sheet({ format, heading = false }: { format: Format; heading?: boolean }) {
  const H = heading ? 'h1' : 'p';
  return (
    <div className="sheet" data-sheet={format}>
      <div className="sheet-paper">
        <H className="disp sheet-title">
          {t.landing.sheet.lines.map((line, i) => (
            <span key={line} className="fill" style={{ fontSize: `${LINES[format][i].size}cqw`, fontStretch: `${LINES[format][i].stretch}%` }}>{line} </span>
          ))}
        </H>
        <div className="sheet-body">
          <p>{t.landing.sheet.text}</p>
          <div className="sheet-cta">
            <Link href="/register" className="btn" transitionTypes={['turn']}>{t.common.startFree}</Link>
            <span>{t.landing.sheet.terms}</span>
          </div>
        </div>
      </div>
      <div className="sheet-tabs" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) =>
          TORN.has(i) ? <i key={i} className="stub" data-n={i % 3} /> : (
            <Link key={i} href="/register" tabIndex={-1} className="tab" data-tear="" transitionTypes={['turn']}>
              <span><b>{t.landing.sheet.tabTitle}</b>{t.landing.sheet.tabText}</span>
            </Link>
          ),
        )}
      </div>
    </div>
  );
}
