import { SiteFooter, SiteHeader } from './SiteHeader';
export function Legal({ title, updated, sections }: { title: string; updated: string; sections: readonly (readonly [string, string])[] }) {
  return <><SiteHeader /><main id="main" className="wrap bg-white py-16 sm:py-24"><h1 className="h1">{title}</h1><p className="mt-4 text-grau-500">{updated}</p><div className="mt-12 grid max-w-[68ch] gap-9">{sections.map(([h, x]) => <section key={h}><h2 className="text-xl font-800">{h}</h2><p className="mt-2 whitespace-pre-line text-lg">{x}</p></section>)}</div></main><SiteFooter /></>;
}
