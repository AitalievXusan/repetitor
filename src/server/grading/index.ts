import type { Article, ExerciseAnswer, ExercisePrompt, ExerciseType, GradeResult, SubmittedAnswer } from '../../lib/content-types';

const UML: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
const clean = (s: string) => s.normalize('NFC').replace(/[„“”«»"]/g, '').replace(/[’`]/g, "'").replace(/\s+([,.!?;:])/g, '$1').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
const flat = (s: string) => s.replace(/[äöüß]/gi, (c) => { const r = UML[c.toLowerCase()]; return c === c.toLowerCase() ? r : r[0].toUpperCase() + r.slice(1); });
const noComma = (s: string) => s.replace(/,/g, '');

export type TextMatch = { ok: boolean; note?: 'umlaut' | 'case' | 'comma' };

/** Сравнение текста: ae вместо ä и строчная буква принимаются с замечанием. */
export function matchText(input: string, accept: string[]): TextMatch {
  const a = clean(input);
  if (!a) return { ok: false };
  const list = accept.map(clean);
  if (list.some((x) => x === a)) return { ok: true };
  if (list.some((x) => flat(x) === flat(a))) return { ok: true, note: 'umlaut' };
  if (list.some((x) => flat(noComma(x)) === flat(noComma(a)))) return { ok: true, note: 'comma' };
  if (list.some((x) => flat(noComma(x)).toLowerCase() === flat(noComma(a)).toLowerCase())) {
    // Первое слово предложения с маленькой буквы не ошибка, существительное внутри ошибка на заметку.
    return { ok: true, note: 'case' };
  }
  return { ok: false };
}

const NOTES = {
  umlaut: 'Засчитано. С немецкой раскладкой пишите',
  case: 'Засчитано. Обратите внимание на заглавные буквы:',
  comma: 'Засчитано. Запятая здесь важна:',
} as const;

export function solutionOf(type: ExerciseType, prompt: ExercisePrompt, answer: ExerciseAnswer): string {
  switch (type) {
    case 'single_choice': return prompt.options?.[answer.index ?? 0] ?? '';
    case 'article': return `${answer.article} ${prompt.q}`;
    case 'match': return (answer.pairs ?? []).map(([l, r]) => `${l} = ${r}`).join('; ');
    default: return answer.accept?.[0] ?? '';
  }
}

export function grade(ex: { type: ExerciseType; prompt: ExercisePrompt; answer: ExerciseAnswer; explanationRu: string }, sub: SubmittedAnswer): GradeResult {
  const solution = solutionOf(ex.type, ex.prompt, ex.answer), base = { solution, explanation: ex.explanationRu };
  switch (ex.type) {
    case 'single_choice': return { ...base, correct: sub.index === ex.answer.index };
    case 'article': return { ...base, correct: sub.article === (ex.answer.article as Article) };
    case 'match': return { ...base, correct: !!sub.pairs && (ex.answer.pairs ?? []).every(([l, r]) => sub.pairs![l] === r) };
    case 'word_order': {
      const m = matchText((sub.words ?? []).join(' '), (ex.answer.accept ?? []).map(noComma));
      return { ...base, correct: m.ok };
    }
    default: {
      const m = matchText(sub.text ?? '', ex.answer.accept ?? []);
      return { ...base, correct: m.ok, note: m.note ? `${NOTES[m.note]} ${solution}` : undefined };
    }
  }
}
