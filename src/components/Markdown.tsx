import Link from 'next/link';
import Md from 'react-markdown';
import gfm from 'remark-gfm';
/** Сырой HTML не выводится: react-markdown его отбрасывает. Ссылки только внутрь сайта. */
export function Markdown({ children, className = '' }: { children: string; className?: string }) {
  return <div className={`md ${className}`}><Md remarkPlugins={[gfm]} disallowedElements={['img']} components={{ a: ({ href, children }) => (href?.startsWith('/') && !href.startsWith('//') ? <Link href={href} className="link font-650">{children}</Link> : <span>{children}</span>) }}>{children}</Md></div>;
}
