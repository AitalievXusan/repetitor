/**
 * Раскладка афиш. Одни и те же числа используют обычная вёрстка (первый экран)
 * и WebGL-сцена, поэтому подмена одного другим незаметна.
 * Единица равна радиусу тумбы, s идёт вдоль поверхности, y вверх.
 */
export type Format = 'landscape' | 'portrait';
export type Placement = { id: string; s: number; y: number; w: number; h: number; r: number };

export const PITCH = (Math.PI * 2) / 7;
export const LEVEL_Y = -1.23;
export const SHEET = {
  landscape: { w: 1.9, h: 1.9 / Math.SQRT2, y: 0.12 },
  portrait: { w: 0.95, h: 0.95 * Math.SQRT2, y: 0.12 },
} as const;
export const COLUMN = { top: 1.98, bottom: -1.88 };

const LEVEL_IDS = ['a0', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
const wrap = (s: number) => (s > Math.PI ? s - Math.PI * 2 : s);
const jitter = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) * 0.5;

export function placements(format: Format): Placement[] {
  const out: Placement[] = [];
  const top = ['f5', 'f4', 'f1', 'f3', 'f2', 'c2', 'b1'];
  top.forEach((id, i) => out.push({ id, s: wrap((i + 0.5) * PITCH), y: 1.37 + jitter(i, 1) * 0.05, w: 0.86, h: 0.86 * Math.SQRT2, r: jitter(i, 2) * 0.05 }));
  const under = format === 'landscape' ? [['f4', -0.52], ['b2', 0.46]] as const : [['b2', 0]] as const;
  under.forEach(([id, s], i) => out.push({ id, s, y: -0.2 + jitter(i, 7) * 0.06, w: 0.98, h: 0.98 * Math.SQRT2, r: jitter(i, 8) * 0.04 }));
  const mid = format === 'landscape' ? ['f2', 'a1', 'f5', 'a2', 'f1'] : ['f2', 'f4', 'f5', 'a2', 'f3', 'f1'];
  const half = SHEET[format].w / 2;
  const step = (Math.PI * 2 - SHEET[format].w) / mid.length;
  mid.forEach((id, i) => out.push({ id, s: wrap(half + step * (i + 0.5)), y: 0.13 + jitter(i, 3) * 0.08, w: 0.92, h: 0.92 * Math.SQRT2, r: jitter(i, 4) * 0.055 }));
  LEVEL_IDS.forEach((id, i) => out.push({ id, s: wrap(i * PITCH), y: LEVEL_Y + jitter(i, 5) * 0.02, w: 0.83, h: 0.83 * Math.SQRT2, r: jitter(i, 6) * 0.03 }));
  return out;
}

/** Подписи к словам на стене. */
export const WORDS: Record<string, string> = {
  f1: 'Schmetterling: бабочка',
  f2: 'Eichhörnchen: белка',
  f3: 'Geschwindigkeitsbegrenzung: ограничение скорости',
  f4: 'Feierabend: конец рабочего дня',
  f5: 'Quatsch: чепуха',
  a0: 'Übung macht den Meister: мастера делает практика',
  a1: 'Eine Brezel, bitte: один брецель, пожалуйста',
  a2: 'Der Zug fällt heute aus: поезд сегодня отменён',
  b1: 'Wie bitte? Простите, что?',
  b2: 'Всё имеет конец, и только колбаса два',
  c1: 'zwischen den Zeilen: между строк',
  c2: 'Tja. Дальше объяснять нечего',
};
