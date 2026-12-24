import { SKILLS } from '@/lib/content-types';
import { ApiError, route } from '@/server/http';
import { canOpen, getLesson, toPublic } from '@/server/learning';
import { apiMe } from '@/server/session';
import { requireLearning } from '@/server/usage';
type C = { params: Promise<{ id: string }> };
export const GET = route<C>(async (_req, { params }) => {
  const me = await apiMe(), { id } = await params, l = await getLesson(id);
  if (!l) throw new ApiError('not_found');
  const ent = await requireLearning(me.id);
  if (!(await canOpen(me.id, ent, id))) throw new ApiError('lesson_locked');
  const ids = new Set(l.exercises.filter((e) => e.usage === 'practice').map((e) => e.id));
  return { id, level: l.lesson.level, titleDe: l.lesson.titleDe, titleRu: l.lesson.titleRu, goals: l.lesson.goals, theoryMd: l.lesson.theoryMd, vocabulary: l.lesson.vocabulary, practice: l.exercises.filter((e) => ids.has(e.id)).map(toPublic), skills: ent.skills ? [...l.blocks].sort((a, b) => SKILLS.indexOf(a.skill) - SKILLS.indexOf(b.skill)).map((b) => ({ id: b.id, skill: b.skill, title: b.content.title })) : [] };
});
