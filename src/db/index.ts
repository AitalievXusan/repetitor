import 'server-only';
import { attachDatabasePool } from '@vercel/functions';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { strictSsl } from './url';

type DB = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };

function connect(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL не задан');
  const pool = new Pool({ connectionString: strictSsl(url), max: 5, idleTimeoutMillis: 5000 });
  if (process.env.VERCEL) attachDatabasePool(pool);
  return drizzle(pool, { schema });
}
/** Подключение создаётся при первом запросе, поэтому сборка не требует базы. */
export const db = new Proxy({} as DB, {
  get(_, key) { g.__db ??= connect(); const v = Reflect.get(g.__db, key); return typeof v === 'function' ? v.bind(g.__db) : v; },
});
export { schema };
