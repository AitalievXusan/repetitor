import Link from 'next/link';
import { FitLines } from '@/components/FitLines';
import { t } from '@/i18n';
const c = t.app.notFound;
export default function NotFound() { return <main className="flex min-h-svh flex-col justify-between gap-10 bg-pink p-[clamp(1.25rem,5vw,4rem)]"><FitLines text={c.lines.join(' ')} max={13} cap={17} /><div><p className="max-w-[40ch] text-2xl font-650">{c.text}</p><Link href="/" className="btn btn-lg mt-6">{c.cta}</Link></div></main>; }
