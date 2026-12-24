'use client';
import { useLayoutEffect, useRef } from 'react';

const useIso = typeof window === 'undefined' ? () => {} : useLayoutEffect;
/** Делит заголовок на строки и растягивает каждую от края до края осью ширины шрифта. */
export function splitLines(text: string, max = 13) {
  const out: string[] = [];
  for (const w of text.split(/\s+/)) { const last = out[out.length - 1]; if (last && (last + ' ' + w).length <= max) out[out.length - 1] = last + ' ' + w; else out.push(w); }
  return out;
}
export function FitLines({ text, max = 13, cap = 30, as: Tag = 'h1', className = '', lang }: { text: string; max?: number; cap?: number; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string; lang?: string }) {
  const box = useRef<HTMLDivElement>(null), lines = splitLines(text, max);
  useIso(() => {
    const el = box.current; if (!el) return;
    const fit = () => {
      const W = el.clientWidth; if (!W) return;
      for (const s of el.querySelectorAll<HTMLElement>('[data-line]')) {
        const set = (size: number, st: number) => { s.style.fontSize = `${size}px`; s.style.fontStretch = `${st}%`; return s.scrollWidth; };
        s.style.width = 'max-content';
        const n = s.textContent!.trim().length; let size = Math.min(W * cap / 100, W * (n > 11 ? 0.19 : n > 7 ? 0.24 : 0.3)), lo = 40, hi = 151;
        if (set(size, lo) > W) { size *= W / s.scrollWidth * 0.99; hi = lo; }
        else if (set(size, hi) <= W) { lo = hi; size = Math.min(size * (W / s.scrollWidth) * 0.99, W * cap / 100 * 1.35); }
        else for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if (set(size, mid) > W) hi = mid; else lo = mid; }
        set(size, lo); s.style.width = '';
      }
    };
    fit(); void document.fonts.ready.then(fit);
    const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, [text, cap, max]);
  return <div ref={box} className="cq"><Tag lang={lang} className={`disp ${className}`}>{lines.map((l, i) => <span key={i} data-line className="fill" style={{ fontSize: `${Math.min(cap, 135 / Math.max(l.length, 4))}cqw`, fontStretch: '80%', marginTop: i ? '0.06em' : undefined }}>{l} </span>)}</Tag></div>;
}
