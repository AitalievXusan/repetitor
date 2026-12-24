import type { Metadata } from 'next';
import Link from 'next/link';
import { BillingButton } from '@/components/app/Settings';
import { DemoCard } from '@/components/DemoCard';
import { PageTurn } from '@/components/PageTurn';
import { Plans } from '@/components/Plans';
import { SiteFooter, SiteHeader } from '@/components/SiteHeader';
import { t } from '@/i18n';
import { PLANNED_LESSONS, PUBLISHED_LESSONS } from '@/lib/catalog';
import { getEntitlements } from '@/server/entitlements';
import { dodoEnv, dodoReady } from '@/server/env';
import { getMe } from '@/server/session';

const p = t.pricing;
export const metadata: Metadata = { title: p.metaTitle, alternates: { canonical: '/pricing' } };
export default async function Pricing() {
  const me = await getMe(), pro = me ? (await getEntitlements(me.id)).plan === 'pro' : false;
  const action = !dodoReady() ? <p className="bg-white px-5 py-4 font-600">{p.notConfigured}</p>
    : pro ? <Link href="/settings" className="btn btn-lg w-full">{p.pro.manage}</Link>
    : me ? <BillingButton action="checkout" className="btn btn-lg w-full">{p.pro.cta}</BillingButton> : <Link href="/register" className="btn btn-lg w-full" transitionTypes={['turn']}>{p.pro.cta}</Link>;
  return <PageTurn><SiteHeader signedIn={!!me} /><main id="main"><Plans lessons={PUBLISHED_LESSONS} planned={PLANNED_LESSONS} title="h1" proAction={action} demo={dodoReady() && dodoEnv() === 'test_mode' ? <DemoCard /> : undefined} /></main><SiteFooter /></PageTurn>;
}
