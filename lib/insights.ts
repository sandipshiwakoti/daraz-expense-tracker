import { MONTHS, plural } from './format';
import { rs } from './money';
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

/** Lines that keep a long scan company before anything has been read. */
const WHILE_STARTING: Insight[] = [
  { kind: 'How it works', text: 'One order page at a time, a few seconds apart, so Daraz is never flooded.' },
  { kind: 'Good to know', text: 'Your current report stays as it is until this scan finishes.' },
  { kind: 'Good to know', text: 'Only completed purchases are added. Cancelled and refunded ones are listed separately.' }
];

/**
 * Facts and advice from the orders read so far: a running story of the
 * user's own spending while the scan works through the rest.
 */
export function insightsFor(items: Item[], progress: ScanProgress): Insight[] {
  const out: Insight[] = [];
  const orders = new Map<string, Item[]>();
  for (const x of items) orders.set(x.orderNo, [...(orders.get(x.orderNo) || []), x]);
  const nOrders = orders.size;
  if (!nOrders) return WHILE_STARTING;

  const paid = items.reduce((a, x) => a + x.paid, 0);
  const delivery = items.reduce((a, x) => a + x.deliveryShare, 0);
  const saved = items.reduce((a, x) => a + x.voucherShare, 0);

  out.push({ kind: 'So far', text: `${rs(paid)} across ${plural(nOrders, 'order')}, about ${rs(paid / nOrders)} per order.` });

  if (delivery > 0 && paid > 0) {
    const pct = Math.round((delivery / paid) * 100);
    out.push({ kind: 'Delivery', text: `${rs(delivery)} has gone on delivery so far${pct >= 1 ? `, ${pct}% of what you paid` : ''}.` });
  }

  if (saved > 0) out.push({ kind: 'Vouchers', text: `Vouchers have saved you ${rs(saved)} so far.` });

  const top = items.reduce<Item | null>((a, x) => (!a || x.paid > a.paid ? x : a), null);
  if (top && nOrders >= 3) out.push({ kind: 'Priciest so far', text: `${top.name}, ${rs(top.paid)}.` });

  const byName = new Map<string, number>();
  for (const x of items) byName.set(x.name, (byName.get(x.name) || 0) + 1);
  const [againName, againCount] = [...byName].sort((a, b) => b[1] - a[1])[0] || ['', 0];
  if (againCount >= 2) out.push({ kind: 'Bought again', text: `${againName}: ${againCount} times so far.` });

  const byMonth = new Map<string, Set<string>>();
  for (const x of items) {
    const k = x.placedAt.slice(0, 7);
    byMonth.set(k, (byMonth.get(k) || new Set()).add(x.orderNo));
  }
  const [busyKey, busySet] = [...byMonth].sort((a, b) => b[1].size - a[1].size)[0] || ['', new Set()];
  if (busySet.size >= 3) {
    out.push({ kind: 'Busiest month', text: `${MONTHS[Number(busyKey.slice(5, 7)) - 1]} ${busyKey.slice(0, 4)}, with ${plural(busySet.size, 'order')}.` });
  }

  // Advice from their own numbers: single-item orders each carry a delivery fee.
  const singles = [...orders.values()].filter((xs) => xs.length === 1 && xs[0].deliveryShare > 0);
  const singleDelivery = singles.reduce((a, xs) => a + xs[0].deliveryShare, 0);
  if (singles.length >= 3 && singleDelivery > 0) {
    out.push({
      kind: 'Tip',
      text: `${singles.length} of these orders had just one item; their delivery came to ${rs(singleDelivery)}. Bundling purchases is one way to cut that.`
    });
  }

  const oldest = items.reduce((a, x) => (x.placedAt < a ? x.placedAt : a), items[0].placedAt);
  out.push({ kind: 'Going back', text: `Reached orders from ${MONTHS[Number(oldest.slice(5, 7)) - 1]} ${oldest.slice(0, 4)}.` });

  const half = progress.total >= 10 && progress.read >= progress.total / 2;
  if (half) out.push({ kind: 'Progress', text: `Past halfway: ${progress.read} of ${progress.total} orders read.` });

  return out;
}
