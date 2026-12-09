/**
 * Writes store-assets/listing-preview.html: a rough, local mock-up of how the
 * Chrome Web Store listing reads, built from STORE_LISTING.md, the store
 * images and the version in package.json. Not the store's real design (and no
 * Google branding): use it to check wording and images. For the real page,
 * publish as Unlisted or Private (see STORE_LISTING.md).
 *
 *   npm run store-preview
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const listing = readFileSync(join(root, 'STORE_LISTING.md'), 'utf8');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const section = (title) => {
  const m = new RegExp(`## ${title}[^\\n]*\\n([\\s\\S]*?)(?=\\n## |$)`).exec(listing);
  if (!m) throw new Error(`STORE_LISTING.md has no "${title}" section`);
  return m[1].trim();
};
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

/** The listing's small markdown subset: paragraphs, **bold**, "1." and "•" lists. */
function render(md) {
  return md
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n');
      if (lines.every((l) => /^\d+\.\s/.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\.\s/, ''))}</li>`).join('')}</ol>`;
      const isItem = (l) => l.startsWith('•') || /^\d+\.\s/.test(l);
      const head = isItem(lines[0]) ? '' : `<p>${inline(lines.shift())}</p>`;
      const bullets = lines.filter((l) => l.startsWith('•'));
      const steps = lines.filter((l) => /^\d+\.\s/.test(l));
      const rest = lines.filter((l) => !isItem(l));
      return (
        head +
        (steps.length ? `<ol>${steps.map((l) => `<li>${inline(l.replace(/^\d+\.\s/, ''))}</li>`).join('')}</ol>` : '') +
        (bullets.length ? `<ul>${bullets.map((l) => `<li>${inline(l.replace(/^•\s*/, ''))}</li>`).join('')}</ul>` : '') +
        rest.map((l) => `<p>${inline(l)}</p>`).join('')
      );
    })
    .join('\n');
}

const shots = readdirSync(join(root, 'store-assets')).filter((f) => /^screenshot-\d.*\.png$/.test(f)).sort();

const zip = join(root, `dist/daraz-expense-tracker-${pkg.version}-chrome.zip`);
let size = '';
try {
  size = `${Math.round(statSync(zip).size / 1024)} KB`;
} catch {
  size = 'run npm run zip';
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Store listing preview (local mock-up)</title>
<style>
  body { margin: 0; background: #fff; color: #1f1f1f; font: 15px/1.6 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  .note { background: #FFF4E5; border-bottom: 1px solid #F5D6A8; padding: 10px 24px; font-size: 13px; }
  main { max-width: 1040px; margin: 0 auto; padding: 32px 24px 64px; }
  .head { display: flex; gap: 24px; align-items: center; }
  .head img { width: 96px; height: 96px; border-radius: 16px; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
  h1 { margin: 0; font-size: 30px; font-weight: 500; }
  .meta { color: #5f6368; font-size: 14px; margin-top: 4px; }
  .add { margin-left: auto; background: #0b57d0; color: #fff; border: 0; border-radius: 999px; padding: 10px 24px; font-size: 15px; font-weight: 500; }
  .shots { margin: 32px 0; display: flex; gap: 16px; overflow-x: auto; }
  .shots img { height: 360px; border-radius: 12px; border: 1px solid #e0e0e0; }
  .cols { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 48px; }
  h2 { font-size: 20px; font-weight: 500; margin: 0 0 12px; }
  .short { font-size: 17px; color: #3c4043; }
  .desc p { margin: 10px 0; }
  .desc ul, .desc ol { margin: 6px 0 14px; padding-left: 22px; }
  dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; font-size: 14px; }
  dt { color: #5f6368; }
  dd { margin: 0; }
  .tile { margin-top: 24px; }
  .tile img { width: 220px; border-radius: 8px; border: 1px solid #e0e0e0; }
  @media (max-width: 760px) { .cols { grid-template-columns: 1fr; } .add { display: none; } .shots img { height: 220px; } }
</style>
</head>
<body>
<div class="note">Local mock-up from STORE_LISTING.md. The real store page looks different; to see it, publish as Unlisted or Private.</div>
<main>
  <div class="head">
    <img src="../public/icon/128.png" alt="" />
    <div>
      <h1>${esc(section('Name'))}</h1>
      <div class="meta">${esc(section('Category').split('\n')[0])} · No ratings yet</div>
    </div>
    <button class="add" type="button">Add to Chrome</button>
  </div>
  <div class="shots">${shots.map((f) => `<img src="${f}" alt="" />`).join('')}</div>
  <div class="cols">
    <section>
      <h2>Overview</h2>
      <p class="short">${inline(section('Short description \\(132 characters max\\)'))}</p>
      <div class="desc">${render(section('Detailed description'))}</div>
    </section>
    <aside>
      <h2>Details</h2>
      <dl>
        <dt>Version</dt><dd>${esc(pkg.version)}</dd>
        <dt>Size</dt><dd>${size}</dd>
        <dt>Languages</dt><dd>English</dd>
        <dt>Developer</dt><dd>Open source on GitHub</dd>
        <dt>Privacy</dt><dd>Doesn't collect or use your data</dd>
      </dl>
      <div class="tile"><div class="meta">Small promo tile</div><img src="promo-small-440x280.png" alt="" /></div>
    </aside>
  </div>
</main>
</body>
</html>
`;
writeFileSync(join(root, 'store-assets/listing-preview.html'), html);
console.log('Wrote store-assets/listing-preview.html');
