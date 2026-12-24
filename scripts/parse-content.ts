import fs from 'node:fs';
import path from 'node:path';
import type { ExerciseAnswer, ExercisePrompt, ExerciseType, Skill, SkillContent, VocabItem } from '../src/lib/content-types';
import { LEVELS, type Level } from '../src/lib/levels';

export type Ex = { id: string; type: ExerciseType; topic: string; usage: string; level: Level; lessonId?: string; blockId?: string; position: number; prompt: ExercisePrompt; answer: ExerciseAnswer; explanationRu: string };
export type LessonFile = { id: string; level: Level; position: number; titleDe: string; titleRu: string; goals: string[]; theoryMd: string; vocabulary: VocabItem[]; blocks: { id: string; skill: Skill; content: SkillContent }[]; exercises: Ex[] };

const TYPES: Record<string, ExerciseType> = { c: 'single_choice', g: 'gap_fill', o: 'word_order', m: 'match', a: 'article', t: 'translate' };
const seedOf = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export function shuffle<T>(arr: readonly T[], key: string): T[] {
  const a = [...arr]; let s = seedOf(key) || 1;
  for (let i = a.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = Math.floor((s / 2 ** 32) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** «c Ich ___ Anna. | bin | bist || пояснение». Первый вариант верный, порядок на экране перемешивается. */
export function parseExercise(line: string, id: string, topic: string): Pick<Ex, 'id' | 'type' | 'topic' | 'prompt' | 'answer' | 'explanationRu'> {
  const m = /^([cgomat])(?:@(\w+))?\s+(.+?)\s*\|\|\s*(.+)$/.exec(line);
  if (!m) throw new Error(`${id}: не разобрать строку «${line}»`);
  const [, k, own, body, explanationRu] = m, type = TYPES[k], base = { id, type, topic: own ?? topic, explanationRu };
  const parts = body.split(' | ').map((s) => s.trim()), alts = (s: string) => s.split(' / ').map((x) => x.trim());
  if (type === 'single_choice') { const options = shuffle(parts.slice(1), id); if (options.length < 2) throw new Error(`${id}: мало вариантов`); return { ...base, prompt: { q: parts[0], options }, answer: { index: options.indexOf(parts[1]) } }; }
  if (type === 'gap_fill') { if (!parts[0].includes('___') || !parts[1]) throw new Error(`${id}: нет пропуска или ответа`); return { ...base, prompt: { q: parts[0] }, answer: { accept: alts(parts[1]) } }; }
  if (type === 'word_order') { const accept = alts(parts[0]); const words = accept[0].replace(/[.!?,]/g, '').split(' '); let sh = shuffle(words, id); if (sh.join(' ') === words.join(' ')) sh = [...words.slice(1), words[0]]; return { ...base, prompt: { q: parts[1] ?? '', words: sh }, answer: { accept } }; }
  if (type === 'match') { const pairs = parts[0].split(';').map((p) => p.trim()).filter(Boolean).map((p) => p.split('=').map((x) => x.trim()) as [string, string]); if (pairs.some((p) => p.length !== 2 || !p[1])) throw new Error(`${id}: пара без знака =`); return { ...base, prompt: { q: '', left: pairs.map((p) => p[0]), right: shuffle(pairs.map((p) => p[1]), id) }, answer: { pairs } }; }
  if (type === 'article') { const [noun, ru] = parts[0].split('=').map((x) => x.trim()); if (!['der', 'die', 'das'].includes(parts[1])) throw new Error(`${id}: артикль «${parts[1]}»`); return { ...base, prompt: { q: noun, options: [ru] }, answer: { article: parts[1] as 'der' } }; }
  if (!parts[1]) throw new Error(`${id}: нет перевода`);
  return { ...base, prompt: { q: parts[0] }, answer: { accept: alts(parts[1]) } };
}

const meta = (body: string, key: string) => new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(body)?.[1].trim();

export function parseLessons(text: string): LessonFile[] {
  return text.split(/^=== /m).slice(1).map((chunk) => {
    const nl = chunk.indexOf('\n'), id = chunk.slice(0, nl).trim(), [head, ...rest] = chunk.slice(nl + 1).split(/^--- /m);
    const level = id.slice(0, 2).toUpperCase() as Level, position = Number(id.slice(3)), topic = meta(head, 'topic') ?? 'wortschatz';
    if (!LEVELS.includes(level) || !position) throw new Error(`Плохой код урока ${id}`);
    const L: LessonFile = { id, level, position, titleDe: meta(head, 'de') ?? '', titleRu: meta(head, 'ru') ?? '', goals: (meta(head, 'goals') ?? '').split(';').map((s) => s.trim()).filter(Boolean), theoryMd: '', vocabulary: [], blocks: [], exercises: [] };
    const push = (lines: string[], letter: string, usage: string, t: string, blockId?: string) => lines.forEach((line, i) => L.exercises.push({ ...parseExercise(line, `${id}-${letter}${i + 1}`, t), usage, level, lessonId: id, blockId, position: i + 1 }));
    for (const sec of rest) {
      const e = sec.indexOf('\n'), [name, title = ''] = sec.slice(0, e).split(/:\s*/, 2), body = sec.slice(e + 1).trim(), lines = body.split('\n').map((s) => s.trim()).filter(Boolean);
      if (name === 'theorie') L.theoryMd = body;
      else if (name === 'wortschatz') L.vocabulary = lines.map((l) => { const [de, plural, ru, example] = l.split('|').map((x) => x.trim()); if (!ru) throw new Error(`${id}: слово «${l}»`); return { de, plural: plural || undefined, ru, example: example || undefined }; });
      else if (name === 'uebung') push(lines, 'p', 'practice', topic);
      else if (name === 'quiz') push(lines, 'q', 'quiz', topic);
      else {
        const skill = name as Skill, blockId = `${id}-${skill}`, qs = lines.filter((l) => l.startsWith('? ')).map((l) => l.slice(2)), hints = lines.filter((l) => l.startsWith('* ')).map((l) => l.slice(2));
        const plain = body.split('\n').filter((l) => !/^(\? |\* |words:|seconds:)/.test(l.trim())).join('\n').trim();
        const w = meta(body, 'words')?.split('-').map(Number), s = meta(body, 'seconds');
        L.blocks.push({ id: blockId, skill, content: skill === 'hoeren' || skill === 'lesen' ? { title, text: plain } : { title, task: plain, hints, ...(w && { words: [w[0], w[1] ?? w[0]] as [number, number] }), ...(s && { seconds: Number(s) }) } });
        if (qs.length) push(qs, skill[0], 'skill', skill === 'hoeren' ? 'hoeren' : 'lesen', blockId);
      }
    }
    return L;
  });
}

export function loadContent(root = path.join(process.cwd(), 'content')) {
  const read = (f: string) => { const p = path.join(root, f); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r/g, '') : ''; };
  const lessons = LEVELS.flatMap((l) => parseLessons(read(`${l.toLowerCase()}.txt`)));
  const pool = (file: string, usage: 'bank' | 'placement') => read(file).split(/^=== /m).slice(1).flatMap((chunk) => {
    const [head, ...lines] = chunk.split('\n').map((s) => s.trim()).filter(Boolean), [lv, variant = ''] = head.split(' ');
    return lines.map((line, i): Ex => ({ ...parseExercise(line, `${lv.toLowerCase()}-${usage === 'bank' ? 'bank' : variant}-${String(i + 1).padStart(2, '0')}`, 'wortschatz'), usage, level: lv as Level, position: i + 1 }));
  });
  return { lessons, bank: pool('bank.txt', 'bank'), placement: pool('placement.txt', 'placement') };
}
