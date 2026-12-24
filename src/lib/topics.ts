/** Темы, по которым копятся ошибки. Ключ хранится в базе, подпись видит ученик. */
export const TOPICS: Record<string, string> = {
  aussprache: 'Звуки и чтение', zahlen: 'Числа', begruessung: 'Приветствия', sein_haben: 'Глаголы sein и haben', praesens: 'Настоящее время',
  artikel: 'Артикли и род', akkusativ: 'Akkusativ', dativ: 'Dativ', genitiv: 'Genitiv', modalverben: 'Модальные глаголы', trennbar: 'Отделяемые приставки',
  negation: 'nicht и kein', fragen: 'Вопросы', wortstellung: 'Порядок слов', imperativ: 'Повелительное наклонение', plural: 'Множественное число', possessiv: 'Притяжательные местоимения',
  perfekt: 'Perfekt', praeteritum: 'Präteritum', plusquamperfekt: 'Plusquamperfekt', praepositionen: 'Предлоги', wechselpraep: 'Предлоги с двумя падежами', komparativ: 'Степени сравнения',
  nebensatz: 'Придаточные предложения', reflexiv: 'Возвратные глаголы', adjektiv: 'Склонение прилагательных', konjunktiv2: 'Konjunktiv II', konjunktiv1: 'Konjunktiv I', passiv: 'Passiv',
  relativsatz: 'Relativsätze', infinitiv: 'Infinitiv с zu', konnektoren: 'Союзы и связки', partizip: 'Причастия', nomenverb: 'Устойчивые сочетания', modal_subj: 'Модальные глаголы: оттенки', nominalstil: 'Nominalstil',
  idiome: 'Идиомы', register: 'Стиль и регистр', partikeln: 'Частицы doch, ja, mal', wortbildung: 'Словообразование', dach: 'Германия, Австрия, Швейцария', wortschatz: 'Слова', hoeren: 'Понимание на слух', lesen: 'Понимание текста', zeit: 'Время и даты',
};
export const topicLabel = (k: string) => TOPICS[k] ?? k;
