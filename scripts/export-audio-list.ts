import { audioName } from '../src/lib/audio';
import { loadContent } from './parse-content';

const { lessons } = loadContent(), seen = new Set<string>();
const out = (o: object) => console.log(JSON.stringify(o));
out({ file: 'demo.mp3', level: 'A2', lines: [['A', 'Meine Damen und Herren, der Zug nach Hamburg fällt heute leider aus.']] });
for (const l of lessons) {
  const h = l.blocks.find((b) => b.skill === 'hoeren');
  if (h) {
    const lines: [string, string][] = []; let who = 'A';
    for (const raw of h.content.text!.split('\n')) { const m = /^([A-C]):\s*(.*)$/.exec(raw.trim()); if (m) { who = m[1]; lines.push([who, m[2]]); } else if (raw.trim()) lines.push([who, raw.trim()]); }
    out({ file: `hoeren/${l.id}.mp3`, level: l.level, lines });
  }
  for (const v of l.vocabulary) { const f = audioName(v.de); if (!seen.has(f)) { seen.add(f); out({ file: `w/${f}`, level: 'A1', lines: [['B', v.de.replace(/\s*\(.*\)$/, '')]] }); } }
}
