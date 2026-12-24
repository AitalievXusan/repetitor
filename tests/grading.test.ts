import { describe, expect, it } from 'vitest';
import { loadContent } from '../scripts/parse-content';
import { grade, matchText } from '@/server/grading';
describe('ключи', () => {
  it('ae вместо ä и строчная буква принимаются с замечанием', () => {
    expect(matchText('Ich moechte Kaese', ['Ich möchte Käse'])).toEqual({ ok: true, note: 'umlaut' }); expect(matchText('ich möchte käse.', ['Ich möchte Käse'])).toEqual({ ok: true, note: 'case' });
    expect(matchText('  Ich   möchte Käse! ', ['Ich möchte Käse.'])).toEqual({ ok: true }); expect(matchText('Ich möchte Kase', ['Ich möchte Käse']).ok).toBe(false); expect(matchText('', ['x']).ok).toBe(false);
  });
  it('в каждом из уроков свой ключ засчитывается, а случайный ответ нет', () => {
    const { lessons } = loadContent(); expect(lessons).toHaveLength(30);
    for (const e of lessons.flatMap((l) => l.exercises)) {
      const a = e.answer; expect(grade(e, { index: a.index, text: a.accept?.[0], words: a.accept?.[0].split(' '), pairs: a.pairs && Object.fromEntries(a.pairs), article: a.article }).correct, e.id).toBe(true);
      expect(grade(e, { index: 99, text: 'qqq', words: ['qqq'], pairs: {}, article: 'qqq' }).correct, e.id).toBe(false);
    }
  });
});
