import { grade } from '../src/server/grading';
import { TOPICS } from '../src/lib/topics';
import { loadContent } from './parse-content';

const { lessons, bank, placement } = loadContent();
const errors: string[] = [], warn: string[] = [], ids = new Set<string>();
const LEN: Record<string, [number, number]> = { A0: [10, 60], A1: [45, 130], A2: [90, 200], B1: [150, 360], B2: [200, 560], C1: [240, 800], C2: [260, 1000] };
for (const e of [...lessons.flatMap((l) => l.exercises), ...bank, ...placement]) {
  if (ids.has(e.id)) errors.push(`${e.id}: повтор`); ids.add(e.id);
  if (!TOPICS[e.topic]) errors.push(`${e.id}: нет темы ${e.topic}`);
  const a = e.answer, sub = e.type === 'single_choice' ? { index: a.index } : e.type === 'article' ? { article: a.article } : e.type === 'match' ? { pairs: Object.fromEntries(a.pairs!) } : e.type === 'word_order' ? { words: a.accept![0].replace(/[.!?,]/g, '').split(' ') } : { text: a.accept![0] };
  if (!grade(e, sub).correct) errors.push(`${e.id}: эталонный ответ не засчитан`);
  if (e.type === 'single_choice') { const o = e.prompt.options!; if (new Set(o).size !== o.length) errors.push(`${e.id}: одинаковые варианты`); if (a.index! < 0) errors.push(`${e.id}: нет верного`); }
  if (e.type === 'match' && new Set(a.pairs!.map((p) => p[1])).size !== a.pairs!.length) errors.push(`${e.id}: одинаковые правые части`);
}
for (const l of lessons) {
  const n = (u: string) => l.exercises.filter((e) => e.usage === u).length, w = (s?: string) => (s ?? '').split(/\s+/).filter(Boolean).length;
  if (!l.titleDe || !l.titleRu || !l.theoryMd) errors.push(`${l.id}: пустые поля`);
  if (l.vocabulary.length < 8) errors.push(`${l.id}: слов ${l.vocabulary.length}`);
  if (n('practice') < 8) errors.push(`${l.id}: задач ${n('practice')}`);
  if (n('quiz') !== 10) errors.push(`${l.id}: вопросов в квизе ${n('quiz')}`);
  if (l.blocks.length !== 4) errors.push(`${l.id}: навыков ${l.blocks.length}`);
  for (const v of l.vocabulary) if (v.plural && /^[A-ZÄÖÜ]/.test(v.de)) errors.push(`${l.id}: «${v.de}» без артикля`);
  for (const b of l.blocks) if (b.content.text !== undefined) { const c = w(b.content.text), [lo, hi] = LEN[l.level]; if (c < lo || c > hi) warn.push(`${b.id}: ${c} слов (ждём ${lo}–${hi})`); if (l.exercises.filter((e) => e.blockId === b.id).length < 3) errors.push(`${b.id}: мало вопросов`); }
}
console.log(`уроков ${lessons.length}, упражнений ${ids.size}, банк ${bank.length}, тест ${placement.length}`);
if (warn.length) console.log('Замечания:\n' + warn.join('\n'));
if (errors.length) { console.error('Ошибки:\n' + errors.join('\n')); process.exit(1); }
