import { Articles } from '@/components/landing/Articles';
import { Hero } from '@/components/landing/Hero';
import { Levels } from '@/components/landing/Levels';
import { Faq, Final, TutorDemo } from '@/components/landing/Rest';
import { Skills } from '@/components/landing/Skills';
import { Stage } from '@/components/landing/Stage';
import { WordSplit } from '@/components/landing/WordSplit';
import { Plans } from '@/components/Plans';
import { SiteFooter, SiteHeader } from '@/components/SiteHeader';
import { PLANNED_LESSONS, PUBLISHED_LESSONS } from '@/lib/catalog';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="-mt-16">
        <Stage levels={<Levels />}><Hero /></Stage>
        <Articles />
        <WordSplit />
        <TutorDemo />
        <Skills />
        <Plans lessons={PUBLISHED_LESSONS} planned={PLANNED_LESSONS} />
        <Faq />
        <Final />
      </main>
      <SiteFooter />
    </>
  );
}
