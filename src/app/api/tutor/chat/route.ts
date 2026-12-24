import { z } from 'zod';
import { emailReady } from '@/server/env';
import { tutorReply } from '@/server/ai/tutor';
import { ApiError, json, route } from '@/server/http';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
export const maxDuration = 60;
export const POST = route(async (req) => {
  const me = await apiMe(), b = await json(req, z.object({ text: z.string().trim().min(1).max(2000), threadId: z.uuid().optional(), lessonId: z.string().max(40).optional() }));
  if (emailReady() && !me.emailVerified) throw new ApiError('email_not_verified');
  return tutorReply(me, await requireLearning(me.id), b.text, b.threadId, b.lessonId);
});
