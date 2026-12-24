import type { Metadata } from 'next';
import { Legal } from '@/components/Legal';
import { t } from '@/i18n';
export const metadata: Metadata = { title: t.legal.refunds.title };
export default function Refunds() { return <Legal {...t.legal.refunds} />; }
