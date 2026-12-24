'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { api, messageOf } from '@/lib/client';
import type { ExerciseAnswer, ExercisePrompt } from '@/lib/content-types';

function useSave() {
  const r = useRouter(), [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle'), [err, setErr] = useState('');
  const run = async (path: string, body: unknown, method = 'PATCH') => { setState('busy'); setErr(''); try { await api(path, { method, body }); setState('ok'); r.refresh(); return true; } catch (e) { setErr(messageOf(e)); setState('idle'); return false; } };
  return { state, err, run, reset: () => setState('idle') };
}
const Note = ({ s }: { s: ReturnType<typeof useSave> }) => <span role="status" className={`font-650 ${s.err ? 'text-rot' : 'text-das'}`}>{s.err || (s.state === 'ok' ? 'Сохранено' : '')}</span>;

export function ClaimForm() {
  const s = useSave();
  return <form className="grid max-w-md gap-4" onSubmit={async (e) => { e.preventDefault(); if (await s.run('/api/admin/claim', { code: String(new FormData(e.currentTarget).get('code')) }, 'POST')) window.location.href = '/admin'; }}><label className="grid gap-1.5 font-650">Код владельца<input name="code" required autoComplete="off" autoCapitalize="characters" spellCheck={false} className="field num text-xl tracking-wide" /></label>{s.err && <p role="alert" className="font-650 text-rot">{s.err}</p>}<button className="btn btn-lg" disabled={s.state === 'busy'}>Войти в админку</button></form>;
}
export function BudgetForm({ value }: { value: number }) {
  const s = useSave();
  return <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); void s.run('/api/admin/settings', { budget: Number(new FormData(e.currentTarget).get('b')) }); }}><label className="grid gap-1.5 font-650">Дневной бюджет, $<input name="b" type="number" min={0} max={1000} step="0.5" defaultValue={value} className="field num w-40" /></label><button className="btn">Сохранить</button><Note s={s} /></form>;
}
export function UserActions({ id, name, admin, blocked, granted, self }: { id: string; name: string; admin: boolean; blocked: boolean; granted: boolean; self: boolean }) {
  const s = useSave(), d = useRef<HTMLDialogElement>(null), [ask, setAsk] = useState<{ action: string; text: string; yes: string } | null>(null), go = (action: string, extra = {}) => s.run(`/api/admin/users/${id}`, { action, ...extra }, 'POST');
  const confirm = (action: string, text: string, yes: string) => { setAsk({ action, text, yes }); d.current?.showModal(); };
  return (
    <div className="grid gap-6">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void go('grant', { days: Number(f.get('days')), reason: String(f.get('reason')) }); }}>
        <label className="grid gap-1.5 font-650">Подарить Pro, дней<input name="days" type="number" min={1} max={730} defaultValue={30} className="field num w-32" /></label><label className="grid min-w-52 flex-1 gap-1.5 font-650">Причина<input name="reason" maxLength={200} className="field" /></label><button className="btn btn-gelb">Подарить</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {granted && <button className="btn btn-paper btn-sm" onClick={() => void go('revoke')}>Забрать подаренный Pro</button>}
        <button className="btn btn-paper btn-sm" onClick={() => void go('reset_minutes')}>Вернуть 10 минут</button>
        <button className="btn btn-paper btn-sm" onClick={() => confirm('reset_lessons', 'Все пять хвостиков снова станут свободны, открытые уроки закроются. Прогресс останется.', 'Обнулить')}>Обнулить бесплатные уроки</button>
        {!self && (blocked ? <button className="btn btn-sm" onClick={() => void go('unblock')}>Разблокировать</button> : <button className="btn btn-paper btn-sm" onClick={() => confirm('block', `${name} выйдет из аккаунта на всех устройствах и не сможет заниматься.`, 'Заблокировать')}>Заблокировать</button>)}
        {!self && (admin ? <button className="btn btn-paper btn-sm" onClick={() => confirm('remove_admin', `${name} больше не увидит админку.`, 'Забрать права')}>Забрать права админа</button> : <button className="btn btn-paper btn-sm" onClick={() => confirm('make_admin', `${name} получит полный доступ к админке: ученики, уроки, бюджет.`, 'Сделать админом')}>Сделать админом</button>)}
      </div>
      <Note s={s} />
      <dialog ref={d} className="sheet"><h2 className="h2">{ask?.yes}?</h2><p className="mt-4 text-lg">{ask?.text}</p><div className="mt-6 flex gap-3"><button className="btn" onClick={() => { d.current?.close(); if (ask) void go(ask.action); }}>{ask?.yes}</button><button className="btn btn-paper" onClick={() => d.current?.close()}>Не надо</button></div></dialog>
    </div>
  );
}
export function PublishButton({ id, status }: { id: string; status: string }) {
  const s = useSave(), on = status === 'published';
  return <span className="inline-flex items-center gap-3"><button className={`btn btn-sm ${on ? 'btn-paper' : 'btn-gelb'}`} disabled={s.state === 'busy'} onClick={() => void s.run(`/api/admin/lessons/${id}`, { status: on ? 'draft' : 'published' })}>{on ? 'Снять с публикации' : 'Опубликовать'}</button>{s.err && <Note s={s} />}</span>;
}
export function LessonForm({ id, titleDe, titleRu, goals, theoryMd }: { id: string; titleDe: string; titleRu: string; goals: string[]; theoryMd: string }) {
  const s = useSave();
  return (
    <form className="grid gap-5" onChange={s.reset} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void s.run(`/api/admin/lessons/${id}`, { titleDe: f.get('de'), titleRu: f.get('ru'), goals: String(f.get('goals')).split('\n').map((x) => x.trim()).filter(Boolean), theoryMd: f.get('md') }); }}>
      <div className="grid gap-5 md:grid-cols-2"><label className="grid gap-1.5 font-650">Название по-немецки<input name="de" lang="de" required defaultValue={titleDe} className="field font-500" /></label><label className="grid gap-1.5 font-650">Название по-русски<input name="ru" required defaultValue={titleRu} className="field font-500" /></label></div>
      <label className="grid gap-1.5 font-650">Цели, каждая с новой строки<textarea name="goals" rows={4} defaultValue={goals.join('\n')} className="field font-500" /></label>
      <label className="grid gap-1.5 font-650">Правило, Markdown<textarea name="md" rows={16} required defaultValue={theoryMd} spellCheck={false} className="field font-500 leading-relaxed" /></label>
      <div className="flex items-center gap-4"><button className="btn" disabled={s.state === 'busy'}>Сохранить урок</button><Note s={s} /></div>
    </form>
  );
}
export function ExerciseForm({ id, type, prompt, answer, explanationRu, label }: { id: string; type: string; prompt: ExercisePrompt; answer: ExerciseAnswer; explanationRu: string; label: string }) {
  const s = useSave(), [idx, setIdx] = useState(answer.index ?? 0);
  return (
    <details className="border-b border-grau-300 py-3"><summary className="flex flex-wrap items-baseline justify-between gap-3"><span className="font-600">{prompt.q}</span><span className="text-sm text-grau-700">{label}</span></summary>
      <form className="mt-4 grid max-w-3xl gap-4 pb-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void s.run(`/api/admin/exercises/${id}`, { q: f.get('q'), explanationRu: f.get('ex'), ...(type === 'single_choice' && { options: f.getAll('o').map(String), index: idx }), ...((type === 'gap_fill' || type === 'translate') && { accept: String(f.get('accept')).split('\n').map((x) => x.trim()).filter(Boolean) }), ...(type === 'article' && { article: f.get('article') }) }); }}>
        <label className="grid gap-1.5 font-650">Вопрос<input name="q" defaultValue={prompt.q} className="field font-500" /></label>
        {type === 'single_choice' && <fieldset className="grid gap-2"><legend className="mb-1.5 font-650">Варианты, верный отмечен</legend>{prompt.options?.map((o, i) => <span key={i} className="flex items-center gap-3"><input type="radio" name={`r-${id}`} checked={idx === i} onChange={() => setIdx(i)} aria-label={`Верный вариант ${i + 1}`} className="size-5 accent-black" /><input name="o" defaultValue={o} className="field" /></span>)}</fieldset>}
        {(type === 'gap_fill' || type === 'translate') && <label className="grid gap-1.5 font-650">Верные ответы, каждый с новой строки<textarea name="accept" rows={3} defaultValue={answer.accept?.join('\n')} className="field font-500" /></label>}
        {type === 'article' && <label className="grid gap-1.5 font-650">Артикль<select name="article" defaultValue={answer.article} className="field font-500"><option>der</option><option>die</option><option>das</option></select></label>}
        {(type === 'match' || type === 'word_order') && <p className="text-grau-700">{type === 'match' ? answer.pairs?.map(([a, b]) => `${a} = ${b}`).join('; ') : answer.accept?.join(' / ')}. Пары и порядок слов меняются в папке content.</p>}
        <label className="grid gap-1.5 font-650">Пояснение<textarea name="ex" rows={2} defaultValue={explanationRu} className="field font-500" /></label>
        <div className="flex items-center gap-4"><button className="btn btn-sm">Сохранить задание</button><Note s={s} /></div>
      </form>
    </details>
  );
}
