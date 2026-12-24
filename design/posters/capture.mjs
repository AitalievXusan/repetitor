// Снимает афиши в public/posters. Запуск: npm run posters (нужен установленный Chrome).
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../public/posters');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : 'chrome', executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 1500 }, deviceScaleFactor: 0.8 });
await page.goto(pathToFileURL(path.join(here, 'posters.html')).href);
await page.waitForSelector('body[data-ready]');
for (const el of await page.$$('.p')) {
  const id = await el.getAttribute('id');
  const png = await el.screenshot({ type: 'png' });
  const b64 = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, 'data:image/png;base64,' + png.toString('base64'));
  fs.writeFileSync(path.join(out, id + '.webp'), Buffer.from(b64, 'base64'));
}
await browser.close();
