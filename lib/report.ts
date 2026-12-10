import { MONTHS, isoDate, plural, shortDate } from './format';
import { rupees } from './money';
import { isCounted } from './spend';
import type { Item } from './types';

export type Period = 'month' | 'q' | 'year' | 'all' | 'custom';

/** Order numbers grow over time; compare as numbers without losing digits. */
const cmpOrderNo = (a: string, b: string) => (a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0);
const itemIndex = (id: string) => Number(id.slice(id.lastIndexOf('-') + 1)) || 0;

/**
 * Same order as Daraz's own list: newest order first, and products in the
 * order they appear on the order's page.
 */
export function byDarazOrder(a: Item, b: Item): number {
  // Position in Daraz's own list, when the scan recorded it.
  if (a.listPos != null && b.listPos != null && a.listPos !== b.listPos) return a.listPos - b.listPos;
  // Same order: products as they appear on its page.
  if (a.orderNo === b.orderNo) return itemIndex(a.id) - itemIndex(b.id);
  // Otherwise newest first.
  if (a.placedAt !== b.placedAt) return a.placedAt < b.placedAt ? 1 : -1;
  return -cmpOrderNo(a.orderNo, b.orderNo);
}

/** Items that count towards spend, in Daraz's order. */
export const keptItems = (items: Item[]) => items.filter((x) => isCounted(x.status)).sort(byDarazOrder);

export const sum = (xs: Item[], pick: (x: Item) => number) => xs.reduce((a, x) => a + pick(x), 0);
export const paidOf = (xs: Item[]) => sum(xs, (x) => x.paid);
export const priceOf = (xs: Item[]) => sum(xs, (x) => x.unitPrice * x.qty);
export const deliveryOf = (xs: Item[]) => sum(xs, (x) => x.deliveryShare);
export const voucherOf = (xs: Item[]) => sum(xs, (x) => x.voucherShare);
export const orderCount = (xs: Item[]) => new Set(xs.map((x) => x.orderNo)).size;

const ym = (iso: string) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) - 1 });

export interface Range {
  /** 'YYYY-MM-DD', inclusive; empty = open-ended */
  from: string;
  to: string;
}

export const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: 'month', label: 'This month' },
  { id: 'q', label: '3 months' },
  { id: 'year', label: 'This year' },
  { id: 'custom', label: 'Custom' }
];

/** The dates a period covers, inclusive. */
export function periodRange(period: Period, now = new Date(), custom: Range = { from: '', to: '' }): Range {
  if (period === 'custom') return custom;
  if (period === 'year') return { from: `${now.getFullYear()}-01-01`, to: '' };
  if (period === 'q') return { from: isoDate(new Date(now.getFullYear(), now.getMonth() - 2, 1)), to: '' };
  if (period === 'month') return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: '' };
  return { from: '', to: '' };
}

export const inPeriod = (xs: Item[], period: Period, now = new Date(), custom?: Range) => {
  const { from, to } = periodRange(period, now, custom);
  return xs.filter((x) => (!from || x.placedAt >= from) && (!to || x.placedAt <= to));
};

/** "You paid this month", "You paid from 1 Jan to 31 Mar 2026", … */
export function periodLabel(period: Period, custom: Range, now = new Date()): string {
  if (period === 'all') return 'You paid, all time';
  if (period === 'month') return 'You paid this month';
  if (period === 'q') return 'You paid in the last 3 months';
  if (period === 'year') return `You paid in ${now.getFullYear()}`;
  const f = custom.from ? shortDate(custom.from) : '';
  const t = custom.to ? shortDate(custom.to) : '';
  if (f && t) return `You paid from ${f} to ${t}`;
  if (f) return `You paid since ${f}`;
  if (t) return `You paid up to ${t}`;
  return 'You paid, all time';
}

/** Totals for the 12 calendar months ending with the current one. */
export function last12Months(xs: Item[], now = new Date()) {
  return Array.from({ length: 12 }, (_, i) => {
    const dt = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const mine = xs.filter((x) => {
      const d = ym(x.placedAt);
      return d.y === y && d.m === m;
    });
    const end = isoDate(new Date(y, m + 1, 0));
    return { y, m, name: MONTHS[m], total: paidOf(mine), items: mine.length, orders: orderCount(mine), current: i === 11, start: isoDate(dt), end };
  });
}

export function monthGroups(xs: Item[]) {
  const groups: { key: string; label: string; total: number; items: Item[] }[] = [];
  for (const x of xs) {
    const { y, m } = ym(x.placedAt);
    const key = `${y}-${m}`;
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, label: `${MONTHS[m]} ${y}`, total: 0, items: [] };
      groups.push(g);
    }
    g.items.push(x);
    g.total += x.paid;
  }
  return groups;
}

/** '80 items in 48 orders, Jan to Dec 2026' */
export function countText(xs: Item[], long = false): string {
  const base = `${plural(xs.length, 'item')} in ${plural(orderCount(xs), 'order')}`;
  if (!xs.length) return base;
  const first = ym(xs[xs.length - 1].placedAt);
  const last = ym(xs[0].placedAt);
  const name = (m: number) => (long ? MONTHS[m] : MONTHS[m].slice(0, 3));
  const range =
    first.y === last.y
      ? first.m === last.m
        ? `${name(last.m)} ${last.y}`
        : `${name(first.m)} to ${name(last.m)} ${last.y}`
      : `${name(first.m)} ${first.y} to ${name(last.m)} ${last.y}`;
  return `${base}, ${range}`;
}

export function biggest(xs: Item[]) {
  const groups = monthGroups(xs);
  const month = groups.reduce<(typeof groups)[number] | null>((a, g) => (!a || g.total > a.total ? g : a), null);
  const buy = xs.reduce<Item | null>((a, x) => (!a || x.paid > a.paid ? x : a), null);
  return { month, buy };
}

export function toCsv(xs: Item[]): string {
  const cell = (v: string | number) => {
    let s = String(v);
    // Text from Daraz (product names) starting with = + - @ would run as a
    // formula in Excel or Sheets: a leading ' keeps it as plain text.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-?[\d,]+(\.\d+)?$/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows: (string | number)[][] = [
    ['Date', 'Order', 'Product', 'Variant', 'Quantity', 'Unit price', 'Delivery share', 'Voucher share', 'You paid']
  ];
  for (const x of xs) {
    rows.push([x.placedAt, x.orderNo, x.name, x.variant, x.qty, rupees(x.unitPrice), rupees(x.deliveryShare), rupees(x.voucherShare), rupees(x.paid)]);
  }
  return rows.map((r) => r.map(cell).join(',')).join('\n');
}

/** Period, then search on product names. */
export function applyFilter(xs: Item[], f: { period: Period; custom: Range; query: string }, now = new Date()) {
  const q = f.query.trim().toLowerCase();
  const inP = inPeriod(xs, f.period, now, f.custom);
  return q ? inP.filter((x) => x.name.toLowerCase().includes(q)) : inP;
}
