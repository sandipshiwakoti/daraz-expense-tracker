import { PARSER_VERSION } from './config';
import { safeImageUrl } from './daraz/guard';
import { classifyStatus, isFinalLeftOut } from './status';
import type { Item, Order, ParsedOrder } from './types';


/** Counts towards spend: paid for and kept (see lib/status.ts for every case). */
export const isCounted = (status: string) => classifyStatus(status).counted;

/**
 * Turns a parsed detail page into the stored order and its items.
 *
 * Spend rules (PLAN.md §3):
 * - Only delivered or completed items count; cancelled, refunded, returned
 *   and still-in-progress items are left out.
 * - Delivery fees and vouchers are split across an order's kept items by price.
 * - The last kept item gets the rounding remainder, so item amounts add up to the order total.
 */
export function buildOrder(p: ParsedOrder, scannedAt = Date.now()): { order: Order; items: Item[] } {
  const lineTotal = (it: { unitPrice: number; qty: number }) => it.unitPrice * it.qty;
  const itemsSum = p.items.reduce((a, it) => a + lineTotal(it), 0);
  const subtotal = p.subtotal ?? itemsSum;

  // Totals check: subtotal + delivery − voucher should equal the page's total.
  // When it doesn't, the gap is a discount we didn't recognise by name.
  let voucher = p.voucher;
  let totalsMatched = true;
  if (p.paidTotal != null) {
    const expected = subtotal + p.deliveryFee - voucher;
    if (expected !== p.paidTotal) {
      totalsMatched = false;
      const implied = subtotal + p.deliveryFee - p.paidTotal;
      if (implied >= 0) voucher = implied;
    }
  }

  const order: Order = {
    orderNo: p.orderNo,
    placedAt: p.placedAt,
    status: p.status,
    subtotal,
    deliveryFee: p.deliveryFee,
    voucher,
    paidTotal: p.paidTotal ?? subtotal + p.deliveryFee - voucher,
    itemCount: p.items.length,
    scannedAt,
    totalsMatched,
    parser: PARSER_VERSION,
    region: p.region
  };

  // The page-wide status is read from every item's text at once, so in a mixed
  // order it says "cancelled" or "refunded". Use it only when no item has a
  // status of its own; otherwise an item without one stays unknown.
  const anyOwn = p.items.some((it) => it.status);
  const statusOf = (it: { status: string }) => it.status || (anyOwn ? '' : p.status);
  const kept = p.items.filter((it) => isCounted(statusOf(it)));
  const keptSum = kept.reduce((a, it) => a + lineTotal(it), 0) || 1;
  let deliveryLeft = p.deliveryFee;
  let voucherLeft = voucher;
  let keptIndex = 0;

  const items: Item[] = p.items.map((it, i) => {
    const status = statusOf(it);
    const base = {
      id: `${p.orderNo}-${i}`,
      orderNo: p.orderNo,
      placedAt: p.placedAt,
      name: it.name,
      variant: it.variant,
      qty: it.qty,
      unitPrice: it.unitPrice,
      status,
      imageUrl: safeImageUrl(it.imageUrl),
      region: p.region
    };
    if (!isCounted(status)) return { ...base, deliveryShare: 0, voucherShare: 0, paid: 0 };
    keptIndex++;
    const last = keptIndex === kept.length;
    const deliveryShare = last ? deliveryLeft : Math.round((p.deliveryFee * lineTotal(it)) / keptSum);
    const voucherShare = last ? voucherLeft : Math.round((voucher * lineTotal(it)) / keptSum);
    deliveryLeft -= deliveryShare;
    voucherLeft -= voucherShare;
    // A partial refund keeps the item but takes the refunded money off.
    const refund = Math.min(it.refund ?? 0, lineTotal(it) + deliveryShare - voucherShare);
    return { ...base, deliveryShare, voucherShare, refund: refund || undefined, paid: lineTotal(it) + deliveryShare - voucherShare - refund };
  });

  return { order, items };
}

/** What an Update scan knows about an order from the report it's updating. */
export interface KnownOrder {
  placedAt: string;
  /** Status of each of its items. */
  statuses: string[];
  parser?: number;
}

/**
 * Whether an Update scan must re-read an order. Re-read: new orders, orders
 * read by an older parser, anything not finished (on the way, unpaid, refund
 * or cancellation in progress, no status), and delivered items from the last
 * `recentDays` (they can still be returned). Finished, older orders are
 * carried over as they are.
 */
export function needsRead(known: KnownOrder | undefined, recentDays: number, now = new Date()): boolean {
  if (!known) return true;
  if ((known.parser ?? 0) < PARSER_VERSION) return true;
  const ageDays = (now.getTime() - new Date(known.placedAt + 'T00:00:00').getTime()) / 86400000;
  return known.statuses.some((st) => {
    const s = classifyStatus(st);
    if (isFinalLeftOut(s.key)) return false; // refunded, returned, cancelled, delivery failed: done
    if (s.counted) return ageDays < recentDays; // delivered: may still be returned for a while
    return true; // on the way, unpaid, refund or cancellation in progress, unknown
  }) || !known.statuses.length;
}

/** Why an item isn't in the report, in a word or two. */
export const leftOutReason = (status: string) => classifyStatus(status).reason;
/** …and as a sentence. */
export const leftOutWhy = (status: string) => classifyStatus(status).why;
