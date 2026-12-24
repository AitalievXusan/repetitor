import type { Metadata } from 'next';
import { PracticeTabs } from '@/components/app/Practice';
import { Learning } from '@/components/app/Usage';
import { PageTurn } from '@/components/PageTurn';
import { t } from '@/i18n';
import { TOPICS } from '@/lib/topics';
import { practiceTopics } from '@/server/learning';
import { requireMe } from '@/server/session';

export const metadata: Metadata = { title: t.app.practice.title };
export default async function PracticePage({ searchParams }: { searchParams: Promise<{ quiz?: string; topic?: string }> }) {
  const me = await requireMe(), q = await searchParams, has = new Set(await practiceTopics(me.profile.level));
  return <PageTurn><h1 className="h1 mb-8">{t.app.practice.title}</h1><Learning><PracticeTabs topics={Object.keys(TOPICS).filter((x) => has.has(x))} topic={q.topic} daily={q.quiz === 'daily'} /></Learning></PageTurn>;
}
