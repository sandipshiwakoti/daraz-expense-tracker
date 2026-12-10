export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** '2026-12-05' → '5 Dec 2026' */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}

export const timeText = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

/** 'today at 7:40 am', 'yesterday at 7:40 am', 'on 5 Dec at 7:40 am' */
export function whenText(ts: number, now = new Date()): string {
  const d = new Date(ts);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  const prefix = diff === 0 ? 'today' : diff === 1 ? 'yesterday' : `on ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return `${prefix} at ${timeText(ts)}`;
}

/** A timestamp as '5 Dec 2026'. */
export const dateOf = (ts: number) => shortDate(isoDate(new Date(ts)));

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Removes what could identify someone from diagnostic text before it's shown
 * or copied for a public bug report: order numbers and other long numbers
 * (phone numbers, IDs) and email addresses. Prices and dates stay; they're
 * what's needed to fix parsing.
 */
export const redactForSharing = (text: string) =>
  text.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/\d{9,}/g, '[number]');
