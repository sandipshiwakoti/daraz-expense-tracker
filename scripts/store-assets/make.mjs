/**
 * Makes the Chrome Web Store images in store-assets/ from the real built
 * pages, filled with made-up sample orders (mock.js). Uses the Chrome
 * installed on this computer (set CHROME=/path/to/chrome to override).
 *
 *   npm run store-assets
 */
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { marquee, slideHtml, slides } from './slides.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const out = join(root, 'store-assets');
const chrome =
  process.env.CHROME ||
  ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!chrome) throw new Error('Chrome not found; set CHROME=/path/to/chrome');

execSync('npm run build --silent', { cwd: root, stdio: 'ignore' });
const site = mkdtempSync(join(tmpdir(), 'det-store-'));
cpSync(join(root, 'dist/chrome-mv3'), site, { recursive: true });
for (const f of ['mock.js', 'tile.html']) cpSync(join(here, f), join(site, f));
mkdirSync(join(site, 'shots'), { recursive: true });

// Start each page's app only after the sample report is in its database.
for (const page of ['sidepanel.html', 'popup.html', 'privacy.html']) {
  const file = join(site, page);
  let html = readFileSync(file, 'utf8');
  const tag = /<script type="module" crossorigin src="([^"]+)"><\/script>/.exec(html);
  html = html.replace(tag[0], '').replace('</body>', `<script>window.__APP__ = ${JSON.stringify(tag[1])};</script><script src="/mock.js"></script></body>`);
  writeFileSync(file, html);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  let body;
  try {
    body = readFileSync(path);
  } catch {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
try {
  /** Opens a page at 2× for sharp captures and waits until it has drawn. */
  const open = async (page, width, height, ready) => {
    const tab = await browser.newPage();
    await tab.setViewport({ width, height, deviceScaleFactor: 2 });
    await tab.goto(`${base}/${page}`, { waitUntil: 'networkidle0' });
    if (ready) await tab.waitForSelector(ready, { timeout: 15000 });
    await tab.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 300));
    return tab;
  };
  const shot = (name) => join(site, 'shots', name);

  // The product, captured from the real pages with sample data.
  let tab = await open('sidepanel.html', 400, 800, '.summary');
  await tab.screenshot({ path: shot('panel.png') });
  await (await tab.$('.summary')).screenshot({ path: shot('summary.png') });
  await tab.close();

  tab = await open('sidepanel.html', 400, 1000, '.summary');
  await tab.click('.chips button[data-view="excluded"]');
  await new Promise((r) => setTimeout(r, 300));
  // Crop at the end of a whole row, so no product is cut in half.
  const clip = await tab.evaluate(() => {
    const card = document.querySelector('.products').getBoundingClientRect();
    const rows = [...document.querySelectorAll('.list .row')];
    const last = rows[Math.min(6, rows.length - 1)].getBoundingClientRect();
    return { x: card.x, y: card.y, width: card.width, height: last.bottom - card.y - 1 };
  });
  await tab.screenshot({ path: shot('products-excluded.png'), clip });
  await tab.close();

  tab = await open('sidepanel.html', 400, 800, '.summary');
  await tab.click('.head-info .text-link');
  await tab.waitForSelector('.history-list');
  await new Promise((r) => setTimeout(r, 300));
  await tab.screenshot({ path: shot('history.png') });
  await tab.close();

  tab = await open('popup.html', 360, 620, '.card');
  await tab.screenshot({ path: shot('popup.png') });
  await tab.close();

  tab = await open('privacy.html', 720, 900, '.doc');
  await tab.screenshot({ path: shot('privacy.png') });
  await tab.close();

  // The banners, at the store's exact sizes.
  mkdirSync(out, { recursive: true });
  const render = async (html, width, height, file) => {
    const name = `banner-${file}.html`;
    writeFileSync(join(site, name), html);
    const t = await browser.newPage();
    await t.setViewport({ width, height, deviceScaleFactor: 1 });
    await t.goto(`${base}/${name}`, { waitUntil: 'networkidle0' });
    await t.evaluate(() => document.fonts.ready);
    // The logo keeps its rounded corners transparent.
    await t.screenshot({ path: join(out, file), omitBackground: file.startsWith('logo') });
    await t.close();
  };
  for (const s of slides) await render(slideHtml(s), 1280, 800, s.file);
  await render(slideHtml(marquee, 1400, 560), 1400, 560, marquee.file);
  await render(readFileSync(join(site, 'tile.html'), 'utf8'), 440, 280, 'promo-small-440x280.png');
  // Store logo for Microsoft Edge Add-ons, which asks for 300×300: the mark on a white rounded tile.
  await render(
    `<!doctype html><html><body style="margin:0;width:300px;height:300px;background:transparent"><div style="width:300px;height:300px;border-radius:64px;background:#fff;display:flex;align-items:center;justify-content:center"><img src="/icons/mark.svg" width="200" height="200"></div></body></html>`,
    300,
    300,
    'logo-300x300.png'
  );
  console.log(`store-assets: ${[...slides.map((s) => s.file), marquee.file, 'promo-small-440x280.png', 'logo-300x300.png'].join(', ')}`);
} finally {
  await browser.close();
  server.close();
  rmSync(site, { recursive: true, force: true });
}
