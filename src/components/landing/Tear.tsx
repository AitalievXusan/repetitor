'use client';

import { useRouter } from 'next/navigation';

/** Хвостик отрывается, и только потом открывается регистрация. */
export function Tear({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div className="contents" onClickCapture={(e) => {
      const tab = (e.target as HTMLElement).closest<HTMLElement>('.tab');
      if (!tab || e.metaKey || e.ctrlKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault(); e.stopPropagation();
      if (tab.dataset.tear === 'go') return;
      tab.dataset.tear = 'go';
      setTimeout(() => router.push('/register', { transitionTypes: ['turn'] }), 480);
    }}>{children}</div>
  );
}
