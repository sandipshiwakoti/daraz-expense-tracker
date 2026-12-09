import { PARSER_VERSION } from './config';
import { safeImageUrl } from './daraz/guard';
import { classifyStatus } from './status';
import type { Item, Order, ParsedOrder } from './types';

const SETTLED = /deliver|complete|cancel|refund|return|closed/i;

/** Counts towards spend: paid for and kept (see lib/status.ts for every case). */
export const isCounted = (status: string) => classifyStatus(status).counted;
export const isLeftOut = (status: string) => !isCounted(status);
export const isSettled = (status: string) => SETTLED.test(status);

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

  const kept = p.items.filter((it) => isCounted(it.status || p.status));
  const keptSum = kept.reduce((a, it) => a + lineTotal(it), 0) || 1;
  let deliveryLeft = p.deliveryFee;
  let voucherLeft = voucher;
  let keptIndex = 0;

  const items: Item[] = p.items.map((it, i) => {
    const status = it.status || p.status;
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

/** Which orders a scan should read: new ones, plus recent or unsettled ones. */
export function needsRead(
  known: { placedAt: string; status: string; parser?: number } | undefined,
  recentDays: number,
  now = new Date()
): boolean {
  if (!known) return true;
  if (known.parser !== undefined && known.parser < PARSER_VERSION) return true;
  if (!isSettled(known.status)) return true;
  const ageDays = (now.getTime() - new Date(known.placedAt + 'T00:00:00').getTime()) / 86400000;
  return ageDays < recentDays;
}

/** Why an item isn't in the report, in a word or two. */
export const leftOutReason = (status: string) => classifyStatus(status).reason;
