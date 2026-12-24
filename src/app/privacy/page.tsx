import type { Metadata } from 'next';
import { Legal } from '@/components/Legal';
import { t } from '@/i18n';
export const metadata: Metadata = { title: t.legal.privacy.title };
export default function Privacy() { return <Legal {...t.legal.privacy} />; }
