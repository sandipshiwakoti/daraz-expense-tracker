import type { Item } from './types';

export interface Insight {
  /** Short label above the text: "So far", "Tip", … */
  kind: string;
  text: string;
}

export interface ScanProgress {
  /** Orders read so far, and how many there are. */
  read: number;
  total: number;
}

/** Average time one order takes (page load + the polite pause), before we've measured any. */
export const EST_MS_PER_ORDER = 3800;

/** "about 6 min", "under a minute" */
export function durationText(ms: number): string {
  if (ms < 60_000) return 'under a minute';
  const min = Math.round(ms / 60_000);
  if (min < 60) return `about ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `about ${h} h${m ? ` ${m} min` : ''}`;
}

/** "10:42 pm" */
export const clockAt = (ms: number) =>
  new Date(Date.now() + ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

/** General shopping tips and facts about this report. No figures from the user's orders. */
const COMMON: Insight[] = [
  { kind: 'Tip', text: 'Delivery fees add up fastest on small orders. Check the final total at checkout, not just the item price.' },
  { kind: 'Tip', text: 'Vouchers often need a minimum spend. Before adding an extra item to reach it, ask whether you would buy it anyway.' },
  { kind: 'Tip', text: 'Leave things in your cart for a day. Plenty of impulse buys stop looking essential by tomorrow.' },
  { kind: 'Tip', text: 'On multipacks, compare the price per piece. The bigger pack is not always the better deal.' },
  { kind: 'Tip', text: 'Recent reviews with customer photos tell you more than the star rating alone.' },
  { kind: 'Tip', text: 'Keep the box and packaging until you are sure an item works, in case you need to send it back.' },
  { kind: 'Tip', text: 'Sale days make overspending easy. Write a short list before the sale starts and stick to it.' },
  { kind: 'Tip', text: "Check a seller's rating and reviews before ordering, especially for electronics." },
  { kind: 'Tip', text: 'Set yourself a monthly shopping budget, then check it here after each scan.' },
  { kind: 'Did you know', text: 'This report counts what you actually paid: item prices plus delivery, minus vouchers.' },
  { kind: 'Did you know', text: 'Cancelled and refunded items are left out, so your total is what you really spent.' },
  { kind: 'Did you know', text: 'In the full report you can see this month, the last 3 months, this year, or any dates you pick.' },
  { kind: 'Did you know', text: 'You can export the report to Excel, CSV or PDF from the side panel.' },
  { kind: 'Did you know', text: 'Orders are read one page at a time, a few seconds apart, so Daraz is never flooded.' },
  { kind: 'Did you know', text: 'Your current report stays as it is until this scan finishes.' }
];

/** Shuffle once per scan so tips don't always come in the same order. */
function shuffled<T>(xs: T[], seed: number): T[] {
  const out = xs.slice();
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Tips and facts to read during a scan. Mostly general; a few appear only
 * when they fit how this person shops (judged from orders read so far),
 * worded without any of their figures.
 */
export function tipsFor(items: Item[], seed = 1): Insight[] {
  const personal: Insight[] = [];
  const orders = new Map<string, Item[]>();
  for (const x of items) orders.set(x.orderNo, [...(orders.get(x.orderNo) || []), x]);

  if (orders.size >= 6) {
    const singles = [...orders.values()].filter((xs) => xs.length === 1).length;
    if (singles / orders.size >= 0.6) {
      personal.push({ kind: 'Based on your orders', text: 'Many of your orders have just one item. Grouping purchases into fewer orders can save on delivery.' });
    }
    const withVoucher = [...orders.values()].filter((xs) => xs.some((x) => x.voucherShare > 0)).length;
    if (withVoucher / orders.size >= 0.4) {
      personal.push({ kind: 'Based on your orders', text: 'You use vouchers often. Check their expiry dates in your Daraz account so none go to waste.' });
    } else if (withVoucher === 0) {
      personal.push({ kind: 'Based on your orders', text: 'You rarely use vouchers. It is worth a quick look at Daraz vouchers before your next checkout.' });
    }
    const names = new Map<string, number>();
    for (const x of items) names.set(x.name, (names.get(x.name) || 0) + 1);
    if ([...names.values()].some((n) => n >= 2)) {
      personal.push({ kind: 'Based on your orders', text: 'You buy some things again and again. For those, a multipack or bigger size can work out cheaper.' });
    }
  }

  // Personal tips show up early in the rotation once they apply.
  const common = shuffled(COMMON, seed);
  return [...personal.flatMap((p, i) => [p, ...common.slice(i * 3, i * 3 + 3)]), ...common.slice(personal.length * 3)];
}
