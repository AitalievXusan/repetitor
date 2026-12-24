"""Озвучка уроков открытыми немецкими голосами Piper (Thorsten и Kerstin, лицензия CC0).

Нужны: pip install sherpa-onnx==1.12.26 numpy, ffmpeg и модели из
https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models, распакованные в папку VOICES.
Запуск: npx tsx scripts/export-audio-list.ts | VOICES=~/voices python3 scripts/generate-audio.py
"""
import json, os, re, subprocess, sys, wave
import numpy as np
import sherpa_onnx

VOICES = os.path.expanduser(os.environ.get('VOICES', '~/voices'))
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio')
RATE = 22050

def load(name):
    d = f'{VOICES}/vits-piper-de_DE-{name}'
    cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(
        model=f'{d}/de_DE-{name}.onnx', tokens=f'{d}/tokens.txt', data_dir=f'{d}/espeak-ng-data', noise_scale=0.6, noise_scale_w=0.7), num_threads=2))
    return sherpa_onnx.OfflineTts(cfg)

voices = {}
SPEAKER = {'A': 'kerstin-low', 'B': 'thorsten-high', 'C': 'thorsten-high'}
SPEED = {'A0': 0.82, 'A1': 0.88, 'A2': 0.94, 'B1': 1.0, 'B2': 1.04, 'C1': 1.08}

def say(voice, text, speed):
    if voice not in voices: voices[voice] = load(voice)
    a = voices[voice].generate(text, sid=0, speed=speed)
    x = np.asarray(a.samples, dtype=np.float32)
    if a.sample_rate != RATE: x = np.interp(np.arange(0, len(x), a.sample_rate / RATE), np.arange(len(x)), x).astype(np.float32)
    return x / max(0.05, np.abs(x).max()) * 0.8

def write(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', path], stdin=subprocess.PIPE)
    p.communicate((x * 32767).astype(np.int16).tobytes())

for line in sys.stdin:
    job = json.loads(line); path = os.path.join(OUT, job['file'])
    if os.path.exists(path): continue
    speed = SPEED.get(job['level'], 1.0); parts = []
    for who, text in job['lines']:
        text = re.sub(r'[„“»«]', '', text)
        parts += [say(SPEAKER.get(who, 'thorsten-high'), text, speed), np.zeros(int(RATE * (0.45 if len(job['lines']) > 1 else 0.1)), dtype=np.float32)]
    write(path, np.concatenate(parts)); print(job['file'], flush=True)
