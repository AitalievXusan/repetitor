'use client';
import { useState } from 'react';
import { t } from '@/i18n';
const c = t.pricing, CARD = '4242 4242 4242 4242';
export function DemoCard() {
  const [ok, setOk] = useState(false);
  return <div className="mt-6 border-t-2 border-dashed border-black pt-5"><p className="font-800">{c.demoTitle}</p><p className="mt-1">{c.demoText}</p><p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"><span className="num text-2xl font-800">{CARD}</span><button className="link font-650" onClick={() => void navigator.clipboard?.writeText(CARD.replaceAll(' ', '')).then(() => setOk(true)).catch(() => {})}>{ok ? c.copied : c.copy}</button></p></div>;
}
