import type { Metadata } from 'next';
import Link from 'next/link';
import { FitLines } from '@/components/FitLines';
import { PageTurn } from '@/components/PageTurn';
import { t } from '@/i18n';
import { SKILLS } from '@/lib/content-types';
import { requireMe } from '@/server/session';

const PAPER = { hoeren: 'bg-blau', lesen: 'bg-gelb', schreiben: 'bg-white', sprechen: 'bg-pink' } as const;
export const metadata: Metadata = { title: t.app.skills.title };
export default async function SkillsPage() {
  await requireMe();
  return (
    <PageTurn>
      <h1 className="sr-only">{t.app.skills.title}</h1>
      <ul className="grid gap-3">{SKILLS.map((k) => (
        <li key={k}><Link href={`/skills/${k}`} transitionTypes={['turn']} className={`skill-row grid items-end gap-x-10 gap-y-3 px-5 pb-5 pt-4 sm:px-8 md:grid-cols-[1.7fr_1fr] ${PAPER[k]}`}>
          <FitLines as="p" lang="de" cap={24} text={t.landing.skills.items[k].de} />
          <span className="text-lg"><b className="font-800">{t.landing.skills.items[k].ru}</b><span className="mt-1 block max-w-[44ch]">{t.app.skills.intro[k]}</span></span>
        </Link></li>
      ))}</ul>
    </PageTurn>
  );
}
