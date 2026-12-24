'use client';

import { useEffect, useRef, useState } from 'react';
import './stage.css';
import { PITCH, WORDS, type Format } from './wall';
import type { WallScene } from './scene';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * Первый экран свёрстан обычным HTML. Когда страница двинулась и WebGL готов,
 * его место занимает 3D-сцена с теми же афишами: стена сворачивается в тумбу.
 * Без WebGL или при «уменьшить движение» остаётся обычная страница.
 */
export function Stage({ children, levels }: { children: React.ReactNode; levels: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [tipText, setTipText] = useState('');

  useEffect(() => {
    const el = root.current!, cv = canvas.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let scene: WallScene | null = null, raf = 0, off = false, shown = 0, format: Format | null = null, settle = 0;
    const heroEl = el.querySelector<HTMLElement>('.hero')!, gap = el.querySelector<HTMLElement>('.stage-gap')!;
    const items = () => [...el.querySelectorAll<HTMLElement>('.lv > li')];

    const measure = () => {
      if (!scene) return;
      const sheet = [...el.querySelectorAll<HTMLElement>('.sheet')].find((s) => s.offsetWidth > 0)!;
      const r = sheet.getBoundingClientRect(), top = heroEl.getBoundingClientRect().top;
      scene.resize(cv.clientWidth, cv.clientHeight, { width: sheet.offsetWidth, cx: r.left + r.width / 2, cy: r.top - top + r.height / 2 - 64 });
    };
    const tick = () => {
      raf = 0; if (!scene) return;
      const vh = innerHeight, y = -el.getBoundingClientRect().top;
      const target = clamp(y / (heroEl.offsetHeight + gap.offsetHeight * 0.45));
      shown += (target - shown) * 0.22; if (Math.abs(target - shown) < 0.0006) shown = target; else raf = requestAnimationFrame(tick);
      el.dataset.gl = y > 1 || shown > 0.001 ? 'on' : 'ready';
      const li = items(), mid = vh * 0.5; let level = 0;
      const narrow = innerWidth / vh < 1.05;
      li.forEach((n, i) => { const r = n.getBoundingClientRect(); const c = r.top + r.height / 2; if (narrow) n.style.opacity = String(clamp((r.bottom - vh * 0.62) / (vh * 0.2))); if (c < mid + r.height) level = Math.max(level, i + clamp((mid - c) / r.height, i ? -1 : 0, 0)); });
      const snapped = Math.floor(level) + smooth(level % 1);
      const first = li[0].getBoundingClientRect();
      const focus = clamp((vh * 1.25 - first.top) / (vh * 0.8));
      scene.set({ bend: shown, level: clamp(snapped, 0, 6), focus: focus * focus * (3 - 2 * focus) });
    };
    const smooth = (x: number) => { const k = clamp((x - 0.2) / 0.6); return k * k * (3 - 2 * k); };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); if (scene && !settle) { settle = window.setInterval(() => scene?.settle(), 16); window.setTimeout(() => { clearInterval(settle); settle = 0; }, 420); } };

    const start = async () => {
      const f: Format = innerWidth / innerHeight <= 1 ? 'portrait' : 'landscape';
      if (f === format) { measure(); kick(); return; }
      format = f; scene?.dispose(); scene = null;
      try {
        const { WallScene } = await import('./scene');
        if (off) return;
        const next = new WallScene(cv, f, (id) => (id === 'sheet' ? `/posters/sheet-${f}.webp` : `/posters/${id}.webp`));
        await next.load();
        if (off || format !== f) { next.dispose(); return; }
        scene = next; el.dataset.gl = 'ready'; measure(); tick();
      } catch { el.removeAttribute('data-gl'); }
    };

    let px = 0, down = false, moved = 0;
    const onDown = (e: PointerEvent) => { down = true; px = e.clientX; moved = 0; cv.setPointerCapture(e.pointerId); };
    const onMove = (e: PointerEvent) => {
      if (!scene) return;
      if (down) { const dx = e.clientX - px; px = e.clientX; moved += Math.abs(dx); if (Math.abs(dx) > 0) scene.spin(dx); }
      const r = cv.getBoundingClientRect(), id = down && moved > 6 ? null : scene.pick(e.clientX - r.left, e.clientY - r.top);
      setTipText(id ? WORDS[id] ?? '' : '');
      if (tip.current) tip.current.style.transform = `translate(${Math.min(e.clientX - r.left + 18, r.width - 260)}px, ${e.clientY - r.top + 20}px)`;
    };
    const onUp = () => { down = false; scene?.release(); };
    const onLeave = () => { scene?.leave(); setTipText(''); };
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp); cv.addEventListener('pointerleave', onLeave);
    addEventListener('scroll', kick, { passive: true });
    const ro = new ResizeObserver(() => { void start(); }); ro.observe(heroEl);
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 250));
    idle(() => { void start(); });
    return () => {
      off = true; cancelAnimationFrame(raf); clearInterval(settle); ro.disconnect(); removeEventListener('scroll', kick); scene?.dispose();
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointercancel', onUp); cv.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div className="stage" ref={root} data-pitch={PITCH.toFixed(3)}>
      <div className="stage-canvas" aria-hidden="true">
        <canvas ref={canvas} />
        <div ref={tip} className="pointer-events-none absolute left-0 top-0 max-w-64 bg-white px-3 py-1.5 text-[0.9375rem] font-650 leading-snug" hidden={!tipText}>{tipText}</div>
      </div>
      {children}
      <div className="stage-gap" />
      {levels}
    </div>
  );
}
