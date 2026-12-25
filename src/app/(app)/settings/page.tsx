import type { Metadata } from 'next';
import Link from 'next/link';
import { and, eq } from 'drizzle-orm';
import { BillingButton, CancelPro, DeleteAccount, Exit, PasswordForm, ProfileForm } from '@/components/app/Settings';
import { PageTurn } from '@/components/PageTurn';
import { db, schema as s } from '@/db';
import { t } from '@/i18n';
import { getEntitlements } from '@/server/entitlements';
import { requireMe } from '@/server/session';

const c = t.app.settings;
export const metadata: Metadata = { title: c.title };
export default async function SettingsPage() {
  const me = await requireMe(), ent = await getEntitlements(me.id), sub = ent.subscription, day = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: me.profile.timezone });
  const [pw] = await db.select({ id: s.account.id }).from(s.account).where(and(eq(s.account.userId, me.id), eq(s.account.providerId, 'credential')));
  const note = sub?.status === 'past_due' ? c.pastDue : sub?.status === 'on_hold' ? c.onHold : sub?.status === 'pending' ? c.pending : null;
  return (
    <PageTurn>
      <h1 className="h1 mb-8">{c.title}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section className="sheet"><h2 className="h2 mb-6">{c.profile}</h2><ProfileForm name={me.name} goal={me.profile.goal ?? ''} level={me.profile.level} timezone={me.profile.timezone} pending={me.profile.pendingTimezone} /></section>
        <div className="grid gap-5">
          <section className={`p-[clamp(1.25rem,3.2vw,2.5rem)] ${ent.plan === 'pro' ? 'bg-gelb' : 'bg-white'}`}>
            <h2 className="h2">{c.plan}</h2>
            <p className="mt-4 text-lg font-600">{ent.source === 'grant' ? c.granted(day(ent.until!)) : ent.plan === 'pro' && sub ? (sub.cancelAtPeriodEnd || sub.status === 'cancelled' ? c.proUntil(day(sub.periodEnd)) : c.proNext(day(sub.periodEnd))) : c.free}</p>
            {note && <p className="mt-3 max-w-[44ch]">{note}</p>}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              {ent.plan === 'free' && sub?.status !== 'on_hold' && <Link href="/pricing" className="btn">{c.upgrade}</Link>}
              {sub && me.profile.dodoCustomerId && <BillingButton action="portal" className={sub.status === 'on_hold' ? 'btn' : 'btn btn-paper'}>{c.manage}</BillingButton>}
              {ent.source === 'subscription' && sub?.status === 'active' && (sub.cancelAtPeriodEnd ? <BillingButton action="resume">{c.resume}</BillingButton> : <CancelPro />)}
            </div>
          </section>
          {pw && <section className="sheet"><h2 className="h2 mb-5">{c.password}</h2><PasswordForm /></section>}
          <section className="sheet grid justify-items-start gap-5"><p>{me.email}</p><div className="flex flex-wrap gap-3">{me.profile.role === 'admin' && <Link href="/admin" className="btn">{c.admin}</Link>}<Link href="/progress" className="btn btn-paper lg:hidden">{t.app.nav.progress}</Link><Exit /></div><DeleteAccount email={me.email} /></section>
        </div>
      </div>
    </PageTurn>
  );
}
