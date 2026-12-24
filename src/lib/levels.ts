export const LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const isLevel = (v: unknown): v is Level => typeof v === 'string' && (LEVELS as readonly string[]).includes(v);
export const parseLevel = (v: string | null | undefined): Level | null => {
  const up = v?.toUpperCase();
  return isLevel(up) ? up : null;
};
export const nextLevel = (l: Level): Level | null => LEVELS[LEVELS.indexOf(l) + 1] ?? null;

/** Бумага афиши уровня: фон и цвет букв на нём. */
export const LEVEL_PAPER: Record<Level, { bg: string; fg: string }> = {
  A0: { bg: '#ffe000', fg: '#000' },
  A1: { bg: '#ff4f9a', fg: '#000' },
  A2: { bg: '#38a0ff', fg: '#000' },
  B1: { bg: '#ff5a1f', fg: '#000' },
  B2: { bg: '#22d366', fg: '#000' },
  C1: { bg: '#ffffff', fg: '#000' },
  C2: { bg: '#000000', fg: '#ffe000' },
};
export const posterSrc = (l: Level) => `/posters/${l.toLowerCase()}.webp`;
