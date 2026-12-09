/**
 * The store banners: one benefit each, big headline, the real product shown
 * large. Edit wording here, then `npm run store-assets`.
 *
 * Images referenced below are captured from the real pages (with sample
 * data) by make.mjs before these are rendered.
 */

const theme = {
  light: { bg: '#E9EAE4', ink: '#16171C', body: '#45484F', eyebrow: '#B23A0C', accent: '#FF5B14', card: 'rgba(22,23,28,0.22)' },
  dark: { bg: '#16171C', ink: '#F7F7F4', body: '#C9CBC2', eyebrow: '#FF8A57', accent: '#FF5B14', card: 'rgba(0,0,0,0.55)' },
  warm: { bg: '#FFF1E8', ink: '#16171C', body: '#45484F', eyebrow: '#B23A0C', accent: '#FF5B14', card: 'rgba(178,58,12,0.18)' }
};

export const slides = [
  {
    file: 'screenshot-1-overview.png',
    tone: 'light',
    eyebrow: 'Daraz Expense Tracker',
    title: "See what you've really spent on Daraz",
    body: 'Item prices plus delivery, minus vouchers. For Daraz Nepal, Pakistan, Bangladesh and Sri Lanka.',
    visual: `<img class="shot" src="/shots/popup.png" style="width:300px;margin-top:90px" /><img class="shot" src="/shots/panel.png" style="width:360px" />`
  },
  {
    file: 'screenshot-2-breakdown.png',
    tone: 'dark',
    eyebrow: 'Clear totals',
    title: 'Every rupee, explained',
    body: 'What went on items, how much on delivery, and what vouchers saved you. Month by month, or any dates you pick.',
    points: ['At checkout', 'Delivery fees', 'Voucher savings', '12-month bars'],
    visual: `<img class="shot" src="/shots/summary.png" style="width:560px" />`
  },
  {
    file: 'screenshot-3-honest.png',
    tone: 'warm',
    eyebrow: 'Honest numbers',
    title: 'Only what you actually paid',
    body: 'Cancelled, refunded and not-yet-delivered items stay out of your total. You can still see each one, with the reason.',
    visual: `<img class="shot" src="/shots/products-excluded.png" style="width:440px" />`
  },
  {
    file: 'screenshot-4-update.png',
    tone: 'light',
    eyebrow: 'Stays up to date',
    title: 'Update in seconds. Keep every report.',
    body: 'After the first scan, Update reads only new orders and ones that could still change. Earlier reports are kept so you can look back.',
    visual: `<img class="shot" src="/shots/popup.png" style="width:290px;margin-top:70px" /><img class="shot" src="/shots/history.png" style="width:360px" />`
  },
  {
    file: 'screenshot-5-private.png',
    tone: 'dark',
    eyebrow: 'Private by design',
    title: 'Your orders never leave your browser',
    body: 'No account, no server, no tracking. Open source, so anyone can check.',
    points: ['Reads only your order pages', 'Never buys, cancels or changes anything', 'Nothing is sent anywhere', 'Delete your reports any time'],
    visual: `<img class="shot" src="/shots/privacy.png" style="width:470px" />`
  }
];

export const marquee = {
  file: 'marquee-1400x560.png',
  tone: 'dark',
  eyebrow: 'Daraz Expense Tracker',
  title: 'What you really spent on Daraz',
  body: 'Delivery and vouchers included. Private by design.',
  visual: `<img class="shot" src="/shots/summary.png" style="width:520px" />`
};

const fonts = `
  @font-face { font-family: 'U'; src: url('/fonts/Unbounded.woff2') format('woff2'); font-weight: 200 900; }
  @font-face { font-family: 'F'; src: url('/fonts/Figtree.woff2') format('woff2'); font-weight: 300 900; }
  @font-face { font-family: 'B'; src: url('/fonts/Bricolage-Grotesque.woff2') format('woff2'); font-weight: 200 800; }`;

/** One banner as an HTML page of the given size. */
export function slideHtml(s, width = 1280, height = 800) {
  const t = theme[s.tone];
  const wide = width / height > 2;
  const check = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="${t.accent}"/><path d="M5.5 10.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${fonts}
  * { box-sizing: border-box; }
  body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: ${t.bg}; color: ${t.ink}; font-family: 'F', system-ui, sans-serif;
         display: flex; align-items: center; gap: ${wide ? 48 : 56}px; padding: 0 ${wide ? 72 : 64}px; position: relative; }
  body::before { content: ''; position: absolute; right: -140px; bottom: -180px; width: 560px; height: 560px; border-radius: 50%; background: ${t.accent}; opacity: ${s.tone === 'dark' ? 0.16 : 0.1}; }
  .copy { flex: 0 0 ${wide ? 520 : 460}px; position: relative; }
  .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 26px; }
  .brand .tile { width: 44px; height: 44px; border-radius: 12px; background: #fff; display: flex; align-items: center; justify-content: center; }
  .brand span { font-family: 'B', sans-serif; font-weight: 800; font-size: 18px; letter-spacing: -0.02em; }
  .eyebrow { font-size: 15px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: ${t.eyebrow}; margin: 0 0 12px; }
  h1 { font-family: 'U', sans-serif; font-weight: 700; font-size: ${wide ? 46 : 44}px; line-height: 1.12; margin: 0 0 18px; letter-spacing: -0.01em; }
  p { font-size: 20px; line-height: 1.5; color: ${t.body}; margin: 0; }
  ul { list-style: none; padding: 0; margin: 24px 0 0; display: flex; flex-direction: column; gap: 12px; }
  li { display: flex; align-items: center; gap: 12px; font-size: 18px; font-weight: 600; color: ${t.ink}; }
  .visual { flex: 1; display: flex; gap: 24px; justify-content: center; align-items: flex-start; position: relative; }
  .shot { border-radius: 18px; box-shadow: 0 28px 70px ${t.card}; display: block; }
</style></head><body>
  <div class="copy">
    <div class="brand"><div class="tile"><img src="/icons/mark.svg" width="30" height="30" alt=""></div><span>Daraz Expense Tracker</span></div>
    ${s.eyebrow && s.eyebrow !== 'Daraz Expense Tracker' ? `<div class="eyebrow">${s.eyebrow}</div>` : ''}
    <h1>${s.title}</h1>
    <p>${s.body}</p>
    ${s.points ? `<ul>${s.points.map((x) => `<li>${check}${x}</li>`).join('')}</ul>` : ''}
  </div>
  <div class="visual">${s.visual}</div>
</body></html>`;
}
