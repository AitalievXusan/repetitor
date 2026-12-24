// Снимает лист первого экрана как текстуру для 3D-сцены. Нужен запущенный сайт: BASE=http://localhost:3000 npm run posters:sheet
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : 'chrome', executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
for (const [f, vw, vh, scale] of [['landscape', 1700, 1130, 1.6], ['portrait', 700, 1300, 1.7]]) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  await page.goto(base); await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: `html,body,.hero{background:transparent!important}body *{visibility:hidden!important}[data-sheet="${f}"],[data-sheet="${f}"] *{visibility:visible!important}.sheet{filter:none!important}` });
  await page.waitForTimeout(400);
  const png = await page.locator(`[data-sheet="${f}"]`).screenshot({ omitBackground: true });
  const b64 = await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9).split(',')[1]; }, 'data:image/png;base64,' + png.toString('base64'));
  fs.writeFileSync(new URL(`../../public/posters/sheet-${f}.webp`, import.meta.url), Buffer.from(b64, 'base64'));
  await page.close();
}
await browser.close();
