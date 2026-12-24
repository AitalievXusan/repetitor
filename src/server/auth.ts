import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { db, schema } from '@/db';
import { authSecret, emailReady, googleReady, siteUrl } from './env';
import { sendMail } from './mail';

export const auth = betterAuth({
  appName: 'Repetitor',
  baseURL: siteUrl(),
  secret: authSecret(),
  trustedOrigins: [siteUrl(), ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []), ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : [])],
  database: drizzleAdapter(db, { provider: 'pg', schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, rateLimit: schema.rateLimit } }),
  emailAndPassword: {
    enabled: true, minPasswordLength: 8, autoSignIn: true,
    sendResetPassword: async ({ user, url }) => sendMail(user.email, 'Новый пароль для Repetitor', `Чтобы задать новый пароль, откройте ссылку:\n${url}\n\nЕсли вы этого не просили, ничего делать не нужно.`),
  },
  emailVerification: emailReady() ? {
    sendOnSignUp: true, autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => sendMail(user.email, 'Подтвердите адрес для Repetitor', `Откройте ссылку, чтобы включить AI-репетитора:\n${url}`),
  } : undefined,
  socialProviders: googleReady() ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } } : undefined,
  rateLimit: { enabled: process.env.NODE_ENV === 'production', storage: 'database', window: 60, max: 100, customRules: { '/sign-in/email': { window: 60, max: 8 }, '/sign-up/email': { window: 300, max: 8 } } },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/sign-up/email' && ctx.body?.adult !== true) throw new APIError('BAD_REQUEST', { message: 'adult_required' });
    }),
  },
  databaseHooks: {
    user: { create: { after: async (u, ctx) => { await db.insert(schema.profiles).values({ userId: u.id, adultConfirmedAt: ctx?.path === '/sign-up/email' ? new Date() : null }).onConflictDoNothing(); } } },
  },
  plugins: [nextCookies()],
});
