import { db, schema as s } from '@/db';
import { emailReady } from '@/server/env';
import { readAudio, voiceTurn } from '@/server/ai/feedback';
import { ownThread, threadMessages } from '@/server/ai/tutor';
import { getEntitlements } from '@/server/entitlements';
import { ApiError, route } from '@/server/http';
import { apiMe } from '@/server/session';
export const maxDuration = 60;
/** Запись живёт только в памяти запроса: в базу попадает расшифровка. */
export const POST = route(async (req) => {
  const me = await apiMe(), ent = await getEntitlements(me.id);
  if (!ent.voice) throw new ApiError('pro_required');
  if (emailReady() && !me.emailVerified) throw new ApiError('email_not_verified');
  const form = await req.formData(), audio = await readAudio(form), id = form.get('threadId');
  const thread = await ownThread(me.id, typeof id === 'string' && id ? id : undefined);
  const history = (await threadMessages(thread.id, 10)).map((m) => `${m.role === 'user' ? 'Ученик' : 'Репетитор'}: ${m.content.slice(0, 400)}`).join('\n');
  const r = await voiceTurn(me.id, ent, me.profile.level, audio, history);
  await db.insert(s.chatMessages).values([{ threadId: thread.id, role: 'user', content: r.transcript }, { threadId: thread.id, role: 'model', content: `${r.reply_de}${r.note_ru ? `\n\n${r.note_ru}` : ''}` }]);
  return { threadId: thread.id, transcript: r.transcript, reply: r.reply_de, translation: r.reply_ru, note: r.note_ru };
});
