const url = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@localhost:5433/repetitor_test';
if (!/test/.test(url)) throw new Error('TEST_DATABASE_URL должен указывать на тестовую базу: тесты стирают данные');
Object.assign(process.env, { DATABASE_URL: url, DODO_PAYMENTS_API_KEY: 'test', DODO_PAYMENTS_WEBHOOK_KEY: 'whsec_' + Buffer.from('0123456789abcdef0123456789abcdef').toString('base64'), DODO_PRO_PRODUCT_ID: 'pdt_pro', DODO_PAYMENTS_ENVIRONMENT: 'test_mode' });
delete process.env.DATABASE_URL_UNPOOLED; delete process.env.VERCEL; delete process.env.GEMINI_API_KEY; delete process.env.RESEND_API_KEY;
