'use client';
import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import { useUsage } from './Usage';

const c = t.app.skills;
/** Запись голоса. Дорожка микрофона закрывается сразу после остановки. */
export function useRecorder(maxSeconds = 120) {
  const [state, setState] = useState<'idle' | 'rec' | 'ready'>('idle'), [secs, setSecs] = useState(0), [err, setErr] = useState(''), [blob, setBlob] = useState<Blob | null>(null), [level, setLevel] = useState(0);
  const r = useRef<{ rec: MediaRecorder; stream: MediaStream; stopAll: () => void } | null>(null), drop = useRef(false), { touch } = useUsage();
  const start = async () => {
    setErr(''); setBlob(null); setSecs(0); drop.current = false;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) { setErr(c.noMic); return; }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { setErr(c.micDenied); return; }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((x) => MediaRecorder.isTypeSupported(x));
    const rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48_000 }), chunks: Blob[] = [], began = Date.now();
    const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an); const buf = new Uint8Array(an.fftSize);
    const tick = setInterval(() => { an.getByteTimeDomainData(buf); setLevel(Math.min(1, Math.max(...buf.map((x) => Math.abs(x - 128))) / 64)); const s = Math.floor((Date.now() - began) / 1000); setSecs(s); touch(); if (s >= maxSeconds && rec.state === 'recording') rec.stop(); }, 120);
    const stopAll = () => { clearInterval(tick); stream.getTracks().forEach((x) => x.stop()); void ac.close().catch(() => {}); setLevel(0); };
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => { stopAll(); if (drop.current) { setState('idle'); return; } setBlob(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })); setState('ready'); };
    r.current = { rec, stream, stopAll }; rec.start(); setState('rec');
  };
  const stop = () => { if (r.current?.rec.state === 'recording') r.current.rec.stop(); };
  const cancel = () => { drop.current = true; stop(); setBlob(null); setState('idle'); };
  useEffect(() => () => { drop.current = true; if (r.current?.rec.state === 'recording') r.current.rec.stop(); }, []);
  return { state, secs, err, blob, level, start, stop, cancel };
}
export const Meter = ({ level, secs, max }: { level: number; secs: number; max?: number }) => (
  <div className="flex items-center gap-4"><span className="flex h-12 items-center gap-1" aria-hidden="true">{[0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75].map((k, i) => <i key={i} className="w-2 bg-rot transition-[height] duration-100" style={{ height: `${10 + level * k * 90}%` }} />)}</span><span className="num text-2xl font-800">{c.time(secs)}{max && <span className="text-grau-500"> / {c.time(max)}</span>}</span></div>
);
