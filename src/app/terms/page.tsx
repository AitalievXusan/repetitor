import type { Metadata } from 'next';
import { Legal } from '@/components/Legal';
import { t } from '@/i18n';
export const metadata: Metadata = { title: t.legal.terms.title };
export default function Terms() { return <Legal {...t.legal.terms} />; }
