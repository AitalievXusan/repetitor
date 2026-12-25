/** Миграции и загрузка уроков. Запускается перед сборкой на Vercel и командой npm run db:setup. */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as s from '../src/db/schema';
import { strictSsl } from '../src/db/url';
import { audioName } from '../src/lib/audio';
import { loadContent } from './parse-content';

async function main() {
  // Для миграций нужно прямое подключение, без пулера.
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) { console.log('DATABASE_URL не задан, базу пропускаю'); return; }
  const pool = new Pool({ connectionString: strictSsl(url), max: 1 }), db = drizzle(pool, { schema: s });
  await migrate(db, { migrationsFolder: 'drizzle' });
  const { lessons, bank, placement } = loadContent();
  await db.transaction(async (tx) => {
    for (const l of lessons) {
      const vocabulary = l.vocabulary.map((v) => { const f = audioName(v.de); return existsSync(`public/audio/w/${f}`) ? { ...v, audio: `/audio/w/${f}` } : v; });
      const row = { level: l.level, position: l.position, titleDe: l.titleDe, titleRu: l.titleRu, goals: l.goals, theoryMd: l.theoryMd, vocabulary };
      await tx.insert(s.lessons).values({ id: l.id, ...row, status: 'published' }).onConflictDoUpdate({ target: s.lessons.id, set: { ...row, updatedAt: new Date() }, setWhere: sql`${s.lessons.editedAt} is null` });
      for (const b of l.blocks) {
        const audioUrl = b.skill === 'hoeren' && existsSync(`public/audio/hoeren/${l.id}.mp3`) ? `/audio/hoeren/${l.id}.mp3` : null;
        await tx.insert(s.skillBlocks).values({ id: b.id, lessonId: l.id, skill: b.skill, content: b.content, audioUrl }).onConflictDoUpdate({ target: s.skillBlocks.id, set: { content: b.content, audioUrl }, setWhere: sql`not exists (select 1 from lessons where lessons.id = ${l.id} and lessons.edited_at is not null)` });
      }
    }
    const rows = [...lessons.flatMap((l) => l.exercises), ...bank, ...placement];
    for (let i = 0; i < rows.length; i += 200) {
      const part = rows.slice(i, i + 200).map((e) => ({ id: e.id, level: e.level, lessonId: e.lessonId, blockId: e.blockId, usage: e.usage, type: e.type, topic: e.topic, position: e.position, prompt: e.prompt, answer: e.answer, explanationRu: e.explanationRu }));
      await tx.insert(s.exercises).values(part).onConflictDoUpdate({ target: s.exercises.id, set: { usage: sql`excluded.usage`, type: sql`excluded.type`, topic: sql`excluded.topic`, position: sql`excluded.position`, prompt: sql`excluded.prompt`, answer: sql`excluded.answer`, explanationRu: sql`excluded.explanation_ru` }, setWhere: sql`${s.exercises.editedAt} is null` });
    }
  });
  console.log(`база готова: уроков ${lessons.length}, упражнений ${lessons.flatMap((l) => l.exercises).length + bank.length + placement.length}`);
  // Пока администратора нет, каждая сборка печатает новый одноразовый код владельца. В базе лежит только хеш.
  const { rows: [{ n }] } = await db.execute<{ n: number }>(sql`select count(*)::int as n from profiles where role = 'admin'`);
  if (n === 0 && process.env.VERCEL_ENV !== 'preview') {
    const code = randomBytes(8).toString('hex').toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
    const value = createHash('sha256').update(code).digest('hex');
    await db.insert(s.appSettings).values({ key: 'owner_code_hash', value }).onConflictDoUpdate({ target: s.appSettings.key, set: { value, updatedAt: new Date() } });
    console.log(`\n  Код владельца для /admin/claim: ${code}\n`);
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
