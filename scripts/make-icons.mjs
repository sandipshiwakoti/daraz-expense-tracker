/**
 * Renders public/icons/logo.svg into the extension's PNG icons
 * (public/icon/16.png … 128.png), with transparent corners.
 * Uses the Chrome installed on this computer (set CHROME=/path/to/chrome to override).
 *
 *   npm run icons
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'public/icons/logo.svg'), 'utf8');
const chrome =
  process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!chrome) throw new Error('Chrome not found; set CHROME=/path/to/chrome');

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    await page.setContent(`<html><body style="margin:0;background:transparent"><img src="${src}" width="${size}" height="${size}" style="display:block"></body></html>`);
    await page.waitForSelector('img');
    await page.evaluate(() => document.querySelector('img').decode());
    await page.screenshot({ path: join(root, `public/icon/${size}.png`), omitBackground: true });
  }
  console.log('icons: public/icon/16.png, 32.png, 48.png, 128.png');
} finally {
  await browser.close();
}
