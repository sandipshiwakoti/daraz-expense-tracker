/**
 * The store banners: copy on the left, and the real product on a Daraz-orange
 * stage on the right, with a couple of callouts pointing at what matters.
 * Edit wording here, then `npm run store-assets`.
 *
 * Images referenced below are captured from the real pages (with sample
 * data) by make.mjs before these are rendered. Callout figures must match
 * that sample data (mock.js): total Rs 44,098, delivery Rs 2,070, vouchers
 * Rs 1,800, 4 items not counted, biggest month April.
 *
 * In titles, *word* is highlighted: an orange marker on light banners, orange text on dark ones.
 */

const theme = {
  light: { bg: '#FFF8F4', ink: '#1F1F1F', body: '#4A4A4A', eyebrowBg: '#FFE6D9', eyebrow: '#B54004', mark: 'background: linear-gradient(transparent 58%, rgba(248,86,6,0.28) 58%, rgba(248,86,6,0.28) 92%, transparent 92%);' },
  dark: { bg: '#1C1C1C', ink: '#FAFAFA', body: '#B8B8B8', eyebrowBg: 'rgba(248,86,6,0.18)', eyebrow: '#FF9A66', mark: 'color: #FF7A2F;' }
};

const shot = (src, style) => `<img class="shot" src="/shots/${src}" style="${style}" />`;
/** A pill on the stage. `kind`: 'up' (cost), 'save' (green), 'note' (neutral). */
const callout = (text, style, kind = 'note') => `<div class="callout ${kind}" style="${style}"><i></i>${text}</div>`;

export const slides = [
  {
    file: 'screenshot-1-overview.png',
    tone: 'light',
    eyebrow: 'For Daraz Nepal, Pakistan, Bangladesh & Sri Lanka',
    title: "See what you've *really* spent on Daraz",
    body: 'Item prices plus delivery, minus vouchers. One honest total, worked out from your own orders.',
    visual:
      shot('popup.png', 'position:absolute;width:290px;left:56px;top:150px;transform:rotate(-4deg)') +
      shot('panel.png', 'position:absolute;width:350px;right:64px;top:40px') +
      callout('Delivery + Rs 2,070', 'left:40px;top:96px', 'up') +
      callout('Vouchers − Rs 1,800', 'left:120px;bottom:84px', 'save')
  },
  {
    file: 'screenshot-2-breakdown.png',
    tone: 'dark',
    eyebrow: 'Clear totals',
    title: 'Every rupee, *explained*',
    body: 'What went on items, what went on delivery, and what vouchers saved you. Month by month, or any dates you pick.',
    points: ['At checkout, delivery and vouchers', 'Last 12 months at a glance', 'Click a month to see just that month'],
    visual:
      shot('summary.png', 'width:540px;transform:rotate(-2deg)') +
      callout('Biggest month: April', 'right:56px;top:120px', 'note') +
      callout('Vouchers − Rs 1,800', 'left:56px;bottom:120px', 'save')
  },
  {
    file: 'screenshot-3-honest.png',
    tone: 'light',
    eyebrow: 'Honest numbers',
    title: 'Only what you *actually* paid',
    body: 'Cancelled, refunded and not-yet-delivered items stay out of your total, listed under “Not counted” with the reason.',
    visual:
      shot('products-excluded.png', 'width:430px;transform:rotate(2deg)') +
      callout('4 items not counted', 'left:44px;top:110px', 'up') +
      callout('Refunds never inflate your total', 'right:40px;bottom:96px', 'note')
  },
  {
    file: 'screenshot-4-update.png',
    tone: 'dark',
    eyebrow: 'Stays up to date',
    title: 'New orders in *seconds*',
    body: '“Check new orders” reads only new orders and ones that could still change. Earlier reports are kept so you can look back.',
    points: ['Reads only what changed', 'Every past report kept', 'Full rescan any time'],
    visual:
      shot('popup.png', 'position:absolute;width:280px;left:60px;top:170px;transform:rotate(-4deg)') +
      shot('history.png', 'position:absolute;width:340px;right:70px;top:48px') +
      callout('Only new orders read', 'left:56px;top:110px', 'note')
  },
  {
    file: 'screenshot-5-private.png',
    tone: 'light',
    eyebrow: 'Private by design',
    title: 'Your orders *never* leave your browser',
    body: 'No account, no server, no tracking. Open source, so anyone can check.',
    points: ['Reads only your order pages', 'Never buys, cancels or changes anything', 'Delete your reports any time'],
    visual:
      shot('privacy.png', 'width:460px;transform:rotate(-2deg)') +
      callout('0 servers · 0 trackers', 'right:44px;top:100px', 'save')
  }
];

export const marquee = {
  file: 'marquee-1400x560.png',
  tone: 'dark',
  eyebrow: 'Free · Private · Open source',
  title: 'What you *really* spent on Daraz',
  body: 'Delivery and vouchers included, worked out from your own orders.',
  visual: shot('summary.png', 'width:500px;transform:rotate(-2deg)') + callout('Delivery + Rs 2,070', 'left:40px;top:60px', 'up') + callout('Vouchers − Rs 1,800', 'right:40px;bottom:60px', 'save')
};

const fonts = `
  @font-face { font-family: 'F'; src: url('/fonts/Figtree.woff2') format('woff2'); font-weight: 300 900; }`;

const marked = (title) => title.replace(/\*(.+?)\*/g, '<span class="mark">$1</span>');

/** One banner as an HTML page of the given size. */
export function slideHtml(s, width = 1280, height = 800) {
  const t = theme[s.tone];
  const wide = width / height > 2;
  const copyW = wide ? 560 : 500;
  const check = `<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="#F85606"/><path d="M5.6 10.4l2.9 2.9 5.9-6.3" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${fonts}
  * { box-sizing: border-box; }
  body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: ${t.bg}; color: ${t.ink}; font-family: 'F', system-ui, sans-serif; position: relative; }
  .copy { position: absolute; left: ${wide ? 72 : 64}px; top: 0; bottom: 0; width: ${copyW - (wide ? 72 : 64) - 24}px; display: flex; flex-direction: column; justify-content: center; }
  .brand { display: flex; align-items: center; gap: 12px; margin-bottom: ${wide ? 22 : 30}px; }
  .brand .tile { width: 46px; height: 46px; border-radius: 12px; background: #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,.12); }
  .brand span { font-weight: 700; font-size: 18px; letter-spacing: -0.015em; }
  .eyebrow { align-self: flex-start; margin: 0 0 16px; padding: 6px 12px; border-radius: 999px; background: ${t.eyebrowBg}; color: ${t.eyebrow}; font-size: 14px; font-weight: 700; letter-spacing: .02em; }
  h1 { font-weight: 800; font-size: ${wide ? 50 : 50}px; line-height: 1.06; margin: 0 0 20px; letter-spacing: -0.035em; }
  .mark { ${t.mark} padding: 0 2px; }
  p { font-size: ${wide ? 19 : 20}px; line-height: 1.5; color: ${t.body}; margin: 0; }
  ul { list-style: none; padding: 0; margin: 26px 0 0; display: flex; flex-direction: column; gap: 12px; }
  li { display: flex; align-items: center; gap: 12px; font-size: 18px; font-weight: 600; color: ${t.ink}; }
  li svg { flex: none; }

  /* The orange stage the product sits on. */
  .stage { position: absolute; top: ${wide ? 28 : 32}px; bottom: ${wide ? 28 : 32}px; right: ${wide ? 28 : 32}px; left: ${copyW}px; border-radius: 28px; overflow: hidden;
           background: radial-gradient(circle at 1.5px 1.5px, rgba(255,255,255,.22) 1.5px, transparent 0) 0 0 / 22px 22px, linear-gradient(135deg, #FF7A2F 0%, #F85606 45%, #D94A05 100%);
           display: flex; align-items: center; justify-content: center; gap: 24px; }
  .stage::after { content: ''; position: absolute; right: -120px; top: -120px; width: 380px; height: 380px; border-radius: 50%; background: rgba(255,255,255,.10); }
  .shot { position: relative; z-index: 1; border-radius: 16px; display: block; box-shadow: 0 0 0 1px rgba(0,0,0,.08), 0 30px 60px -12px rgba(80,25,0,.55), 0 12px 24px -8px rgba(80,25,0,.35); }
  .callout { position: absolute; z-index: 2; display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 999px; background: #fff; color: #1F1F1F; font-size: 16px; font-weight: 700; white-space: nowrap; box-shadow: 0 10px 24px -6px rgba(60,20,0,.45); }
  .callout i { width: 10px; height: 10px; border-radius: 50%; background: #1F1F1F; }
  .callout.up i { background: #F85606; }
  .callout.save { color: #067647; }
  .callout.save i { background: #12A150; }
</style></head><body>
  <div class="copy">
    <div class="brand"><div class="tile"><img src="/icons/mark.svg" width="30" height="30" alt=""></div><span>Daraz Expense Tracker</span></div>
    ${s.eyebrow ? `<div class="eyebrow">${s.eyebrow}</div>` : ''}
    <h1>${marked(s.title)}</h1>
    <p>${s.body}</p>
    ${s.points ? `<ul>${s.points.map((x) => `<li>${check}${x}</li>`).join('')}</ul>` : ''}
  </div>
  <div class="stage">${s.visual}</div>
</body></html>`;
}
