import { sql } from 'drizzle-orm';
import { bigint, boolean, check, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, smallint, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { LEVELS } from '../lib/levels';
import type { ExerciseAnswer, ExercisePrompt, SkillContent, VocabItem } from '../lib/content-types';

const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts('created_at').notNull().defaultNow();

/* Вход: таблицы Better Auth */
export const user = pgTable('user', {
  id: text('id').primaryKey(), name: text('name').notNull(), email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false), image: text('image'),
  createdAt: created(), updatedAt: ts('updated_at').notNull().defaultNow(),
});
export const session = pgTable('session', {
  id: text('id').primaryKey(), expiresAt: ts('expires_at').notNull(), token: text('token').notNull().unique(),
  createdAt: created(), updatedAt: ts('updated_at').notNull().defaultNow(), ipAddress: text('ip_address'), userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
}, (t) => [index('session_user_idx').on(t.userId)]);
export const account = pgTable('account', {
  id: text('id').primaryKey(), accountId: text('account_id').notNull(), providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'), refreshToken: text('refresh_token'), idToken: text('id_token'),
  accessTokenExpiresAt: ts('access_token_expires_at'), refreshTokenExpiresAt: ts('refresh_token_expires_at'),
  scope: text('scope'), password: text('password'), createdAt: created(), updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [index('account_user_idx').on(t.userId)]);
export const verification = pgTable('verification', {
  id: text('id').primaryKey(), identifier: text('identifier').notNull(), value: text('value').notNull(),
  expiresAt: ts('expires_at').notNull(), createdAt: created(), updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [index('verification_identifier_idx').on(t.identifier)]);

export const rateLimit = pgTable('rate_limit', { id: text('id').primaryKey(), key: text('key').notNull().unique(), count: integer('count').notNull(), lastRequest: bigint('last_request', { mode: 'number' }).notNull() });

export const cefrLevel = pgEnum('cefr_level', LEVELS);
export const skillEnum = pgEnum('skill', ['hoeren', 'lesen', 'schreiben', 'sprechen']);
const uid = () => text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' });

export const profiles = pgTable('profiles', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('student'),
  level: cefrLevel('level').notNull().default('A0'),
  timezone: text('timezone').notNull().default('Asia/Tashkent'),
  pendingTimezone: text('pending_timezone'),
  timezoneChangedAt: ts('timezone_changed_at'),
  goal: text('goal'),
  adultConfirmedAt: ts('adult_confirmed_at'),
  onboardedAt: ts('onboarded_at'),
  blockedAt: ts('blocked_at'),
  dodoCustomerId: text('dodo_customer_id').unique(),
  createdAt: created(),
}, (t) => [check('profiles_role_check', sql`${t.role} IN ('student','admin')`)]);

/* Контент */
export const lessons = pgTable('lessons', {
  id: text('id').primaryKey(), level: cefrLevel('level').notNull(), position: integer('position').notNull(),
  titleDe: text('title_de').notNull(), titleRu: text('title_ru').notNull(),
  goals: jsonb('goals').$type<string[]>().notNull().default([]), theoryMd: text('theory_md').notNull(),
  vocabulary: jsonb('vocabulary').$type<VocabItem[]>().notNull().default([]),
  status: text('status').notNull().default('draft'), updatedAt: ts('updated_at').notNull().defaultNow(),
  /** Правил ли урок человек в админке: такие уроки сид не перезаписывает. */
  editedAt: ts('edited_at'),
}, (t) => [unique('lessons_level_position').on(t.level, t.position), check('lessons_status_check', sql`${t.status} IN ('draft','published')`)]);

export const skillBlocks = pgTable('skill_blocks', {
  id: text('id').primaryKey(), lessonId: text('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  skill: skillEnum('skill').notNull(), content: jsonb('content').$type<SkillContent>().notNull(), audioUrl: text('audio_url'),
}, (t) => [unique('skill_blocks_lesson_skill').on(t.lessonId, t.skill)]);

export const exercises = pgTable('exercises', {
  id: text('id').primaryKey(), level: cefrLevel('level').notNull(),
  lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'cascade' }),
  blockId: text('block_id').references(() => skillBlocks.id, { onDelete: 'cascade' }),
  usage: text('usage').notNull(), type: text('type').notNull(), topic: text('topic').notNull(), position: integer('position').notNull().default(0),
  prompt: jsonb('prompt').$type<ExercisePrompt>().notNull(), answer: jsonb('answer').$type<ExerciseAnswer>().notNull(),
  explanationRu: text('explanation_ru').notNull(), editedAt: ts('edited_at'),
}, (t) => [
  index('exercises_pick_idx').on(t.level, t.usage, t.topic), index('exercises_lesson_idx').on(t.lessonId),
  check('exercises_usage_check', sql`${t.usage} IN ('practice','quiz','bank','placement','skill')`),
  check('exercises_type_check', sql`${t.type} IN ('single_choice','gap_fill','word_order','match','article','translate')`),
]);

/* Прогресс */
export const lessonUnlocks = pgTable('lesson_unlocks', {
  userId: uid(), lessonId: text('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  slot: smallint('slot').notNull(), createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), unique('lesson_unlocks_slot').on(t.userId, t.slot), check('lesson_unlocks_slot_check', sql`${t.slot} BETWEEN 1 AND 5`)]);

export const lessonProgress = pgTable('lesson_progress', {
  userId: uid(), lessonId: text('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  stepsDone: jsonb('steps_done').$type<string[]>().notNull().default([]), bestQuiz: smallint('best_quiz'),
  completedAt: ts('completed_at'), updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.lessonId] })]);

export const quizRuns = pgTable('quiz_runs', {
  id: uuid('id').primaryKey().defaultRandom(), userId: uid(), kind: text('kind').notNull(),
  lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'cascade' }), level: cefrLevel('level').notNull(), day: date('day'),
  exerciseIds: jsonb('exercise_ids').$type<string[]>().notNull(), score: smallint('score'), finishedAt: ts('finished_at'), createdAt: created(),
}, (t) => [index('quiz_runs_user_idx').on(t.userId, t.createdAt), check('quiz_runs_kind_check', sql`${t.kind} IN ('lesson','daily','placement')`)]);

export const exerciseAttempts = pgTable('exercise_attempts', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(), userId: uid(),
  exerciseId: text('exercise_id').notNull().references(() => exercises.id, { onDelete: 'cascade' }),
  quizRunId: uuid('quiz_run_id').references(() => quizRuns.id, { onDelete: 'cascade' }),
  answer: jsonb('answer').notNull(), isCorrect: boolean('is_correct').notNull(), createdAt: created(),
}, (t) => [index('attempts_user_idx').on(t.userId, t.createdAt), index('attempts_run_idx').on(t.quizRunId)]);

export const submissions = pgTable('submissions', {
  id: uuid('id').primaryKey().defaultRandom(), userId: uid(),
  blockId: text('block_id').notNull().references(() => skillBlocks.id, { onDelete: 'cascade' }), skill: skillEnum('skill').notNull(),
  text: text('text').notNull(), feedback: jsonb('feedback').notNull(), score: smallint('score').notNull(), createdAt: created(),
}, (t) => [index('submissions_user_idx').on(t.userId, t.createdAt), check('submissions_score_check', sql`${t.score} BETWEEN 0 AND 100`)]);

export const mistakes = pgTable('mistakes', {
  userId: uid(), topic: text('topic').notNull(), wrong: integer('wrong').notNull().default(0), correct: integer('correct').notNull().default(0), lastAt: ts('last_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.topic] })]);

export const dailyUsage = pgTable('daily_usage', {
  userId: uid(), day: date('day').notNull(), secondsUsed: numeric('seconds_used', { precision: 8, scale: 1, mode: 'number' }).notNull().default(0), lastTickAt: ts('last_tick_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.day] }), index('daily_usage_day_idx').on(t.day)]);

/* Чат */
export const chatThreads = pgTable('chat_threads', {
  id: uuid('id').primaryKey().defaultRandom(), userId: uid(), lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'set null' }), createdAt: created(),
}, (t) => [index('chat_threads_user_idx').on(t.userId, t.createdAt)]);
export const chatMessages = pgTable('chat_messages', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(), threadId: uuid('thread_id').notNull().references(() => chatThreads.id, { onDelete: 'cascade' }),
  role: text('role').notNull(), content: text('content').notNull(), createdAt: created(),
}, (t) => [index('chat_messages_thread_idx').on(t.threadId, t.id), check('chat_messages_role_check', sql`${t.role} IN ('user','model')`)]);

/* Оплата */
export const subscriptions = pgTable('subscriptions', {
  dodoSubscriptionId: text('dodo_subscription_id').primaryKey(), userId: uid(), productId: text('product_id').notNull(), status: text('status').notNull(),
  currentPeriodEnd: ts('current_period_end').notNull(), cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  accessRevokedAt: ts('access_revoked_at'), environment: text('environment').notNull(), lastEventAt: ts('last_event_at').notNull(), syncedAt: ts('synced_at'), createdAt: created(),
}, (t) => [
  index('subscriptions_user_idx').on(t.userId),
  check('subscriptions_status_check', sql`${t.status} IN ('pending','active','on_hold','paused','cancelled','failed','expired','past_due')`),
  check('subscriptions_env_check', sql`${t.environment} IN ('test_mode','live_mode')`),
]);
export const webhookEvents = pgTable('webhook_events', {
  webhookId: text('webhook_id').primaryKey(), type: text('type').notNull(), payload: jsonb('payload').notNull(), receivedAt: ts('received_at').notNull().defaultNow(), processedAt: ts('processed_at'), error: text('error'),
});
/** Pro, выданный вручную из админки. */
export const proGrants = pgTable('pro_grants', {
  id: uuid('id').primaryKey().defaultRandom(), userId: uid(), until: ts('until').notNull(), reason: text('reason').notNull().default(''), grantedBy: text('granted_by').references(() => user.id, { onDelete: 'set null' }), revokedAt: ts('revoked_at'), createdAt: created(),
}, (t) => [index('pro_grants_user_idx').on(t.userId)]);

/* Служебное */
export const aiUsage = pgTable('ai_usage', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(), userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
  feature: text('feature').notNull(), model: text('model').notNull(), inputTokens: integer('input_tokens').notNull(), outputTokens: integer('output_tokens').notNull(),
  costUsd: numeric('cost_usd', { precision: 10, scale: 6, mode: 'number' }).notNull(), createdAt: created(),
}, (t) => [index('ai_usage_day_idx').on(t.createdAt), index('ai_usage_user_idx').on(t.userId, t.createdAt)]);
export const appSettings = pgTable('app_settings', { key: text('key').primaryKey(), value: jsonb('value').notNull(), updatedAt: ts('updated_at').notNull().defaultNow() });
export const auditLog = pgTable('audit_log', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(), actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
  action: text('action').notNull(), target: text('target').notNull().default(''), details: jsonb('details').notNull().default({}), createdAt: created(),
}, (t) => [index('audit_log_created_idx').on(t.createdAt)]);
