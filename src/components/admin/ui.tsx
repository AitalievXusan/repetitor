export const dt = (d: Date | string | null, tz = 'Asia/Tashkent') => (d ? new Date(d).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: tz }) : '');
export const usd = (n: number) => `$${n.toFixed(n && n < 0.1 ? 4 : 2)}`;
export const Tag = ({ tone = 'grau', children }: { tone?: 'gelb' | 'gruen' | 'rot' | 'grau' | 'black'; children: React.ReactNode }) => <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-sm font-700 ${{ gelb: 'bg-gelb', gruen: 'bg-gruen', rot: 'bg-rot text-white', grau: 'bg-grau-100', black: 'bg-black text-white' }[tone]}`}>{children}</span>;
export function Table({ head, rows, empty = 'Пока пусто' }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-grau-500">{empty}</p>;
  return <div className="-mx-1 overflow-x-auto px-1"><table className="w-full border-collapse text-[0.9875rem]"><thead><tr>{head.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b-4 border-black py-2.5 pr-5 text-left font-750">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i} className="hover:bg-grau-50">{r.map((c, k) => <td key={k} className="border-b border-grau-300 py-3 pr-5 align-top">{c}</td>)}</tr>)}</tbody></table></div>;
}
export const Fact = ({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) => <div className="border-t-4 border-black pt-3"><dt className="font-600">{label}</dt><dd className="disp num mt-2 text-5xl">{value}</dd>{note && <dd className="mt-2 text-grau-700">{note}</dd>}</div>;
/** Столбцы по дням с подписями. */
export function Days({ data, unit }: { data: { day: string; n: number }[]; unit: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return <div className="flex h-56 items-end gap-1.5">{data.map((d) => <div key={d.day} className="group flex h-full flex-1 flex-col justify-end text-center" title={`${d.day.slice(8)}.${d.day.slice(5, 7)}: ${unit(d.n)}`}><span className="num text-sm font-700">{d.n || ''}</span><span className={`block ${d.n ? 'bg-black group-hover:bg-die' : 'bg-grau-300'}`} style={{ height: `${Math.max(1.5, (d.n / max) * 82)}%` }} /><span className="num mt-1.5 text-xs text-grau-700">{d.day.slice(8)}</span></div>)}</div>;
}
