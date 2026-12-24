import { route } from '@/server/http';
import { finishQuiz } from '@/server/learning';
import { apiMe } from '@/server/session';
type C = { params: Promise<{ runId: string }> };
export const POST = route<C>(async (_req, { params }) => finishQuiz((await apiMe()).id, (await params).runId));
