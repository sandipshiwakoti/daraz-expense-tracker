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
for (const f of ['mock.js', 'frame.html', 'tile.html']) cpSync(join(here, f), join(site, f));

// Start each page's app only after the sample report is in its database.
for (const page of ['sidepanel.html', 'popup.html']) {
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
  const capture = async (page, size, file, ready) => {
    const tab = await browser.newPage();
    await tab.setViewport({ ...size, deviceScaleFactor: 2 });
    await tab.goto(`${base}/${page}`, { waitUntil: 'networkidle0' });
    if (ready) await tab.waitForSelector(ready, { timeout: 15000 });
    await tab.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 400));
    await tab.screenshot({ path: file });
    await tab.close();
  };
  // The panels at 2× for sharpness, then the store-sized compositions at 1×.
  await capture('sidepanel.html', { width: 400, height: 800 }, join(site, 'panel.png'), '.summary');
  await capture('popup.html', { width: 360, height: 620 }, join(site, 'popup.png'), '.card');
  mkdirSync(out, { recursive: true });
  const store = async (page, width, height, file) => {
    const tab = await browser.newPage();
    await tab.setViewport({ width, height, deviceScaleFactor: 1 });
    await tab.goto(`${base}/${page}`, { waitUntil: 'networkidle0' });
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: join(out, file) });
    await tab.close();
  };
  await store('frame.html', 1280, 800, 'screenshot-1280x800.png');
  await store('tile.html', 440, 280, 'promo-small-440x280.png');
  console.log('store-assets: screenshot-1280x800.png, promo-small-440x280.png');
} finally {
  await browser.close();
  server.close();
  rmSync(site, { recursive: true, force: true });
}
