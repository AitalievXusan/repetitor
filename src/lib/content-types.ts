export type ExerciseType = 'single_choice' | 'gap_fill' | 'word_order' | 'match' | 'article' | 'translate';
export type Article = 'der' | 'die' | 'das';
export type Skill = 'hoeren' | 'lesen' | 'schreiben' | 'sprechen';
export const SKILLS: Skill[] = ['hoeren', 'lesen', 'schreiben', 'sprechen'];

export type VocabItem = { de: string; plural?: string; ru: string; example?: string; audio?: string };

export type ExercisePrompt = {
  /** вопрос, предложение с ___ или русская фраза */ q: string;
  options?: string[]; words?: string[]; left?: string[]; right?: string[];
};
export type ExerciseAnswer = { index?: number; accept?: string[]; pairs?: [string, string][]; article?: Article };

export type SkillContent = {
  title: string;
  /** Hören: расшифровка, строки вида «A: …». Lesen: текст. */ text?: string;
  /** Schreiben и Sprechen: задание по-русски */ task?: string;
  hints?: string[]; words?: [number, number]; seconds?: number;
};

/** То, что можно отправить в браузер: без ответов. */
export type PublicExercise = { id: string; type: ExerciseType; topic: string; prompt: ExercisePrompt };
export type SubmittedAnswer = { index?: number; text?: string; words?: string[]; pairs?: Record<string, string>; article?: string };
export type GradeResult = { correct: boolean; solution: string; note?: string; explanation: string };
