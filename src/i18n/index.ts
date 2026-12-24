import { ru } from './ru';

/** Строки сайта и кабинета живут в src/i18n. Новый язык: скопировать папку ru и выбрать словарь здесь. Админка только на русском, её тексты лежат рядом с кодом. */
export const t = ru;
export type Dictionary = typeof ru;

/** plural(3, ['урок', 'урока', 'уроков']) вернёт «урока». */
export function plural(n: number, forms: readonly [string, string, string]) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2];
}
export const count = (n: number, forms: readonly [string, string, string]) => `${n} ${plural(n, forms)}`;
