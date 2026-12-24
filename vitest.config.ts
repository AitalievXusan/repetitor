import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { '@': at('./src'), 'server-only': at('./tests/empty.ts') } },
  // Тесты стирают данные, поэтому базу для них задают отдельной переменной.
  test: { environment: 'node', fileParallelism: false, testTimeout: 20_000, setupFiles: ['./tests/setup.ts'], include: ['tests/**/*.test.ts'] },
});
