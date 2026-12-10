import { describe, expect, it } from 'vitest';
import { parseAmount, rs } from '../lib/money';
import { buildOrder, needsRead } from '../lib/spend';
import type { ParsedOrder } from '../lib/types';

const parsed = (over: Partial<ParsedOrder> = {}): ParsedOrder => ({
  orderNo: '1',
  placedAt: '2026-12-05',
  status: 'delivered',
  subtotal: 100000,
  deliveryFee: 10000,
  voucher: 3000,
  paidTotal: 107000,
  items: [
    { name: 'A', variant: '', qty: 1, unitPrice: 70000, status: 'delivered', imageUrl: '' },
    { name: 'B', variant: '', qty: 3, unitPrice: 10000, status: 'delivered', imageUrl: '' }
  ],
  ...over
});

describe('money', () => {
  it('parses Daraz amounts to paisa', () => {
    expect(parseAmount('Rs. 1,299')).toBe(129900);
    expect(parseAmount('Rs. 1,299.5')).toBe(129950);
    expect(parseAmount('-Rs. 30')).toBe(-3000);
    expect(parseAmount('Rs. -30')).toBe(-3000);
    expect(parseAmount('Total')).toBeNull();
  });
  it('formats rupees like the design', () => {
    expect(rs(12345600)).toBe('Rs 1,23,456');
  });
});

describe('spend rules', () => {
  it('splits delivery and voucher by price and adds up to the order total', () => {
    const { order, items } = buildOrder(parsed());
    expect(order.totalsMatched).toBe(true);
    expect(items[0].deliveryShare).toBe(7000);
    expect(items[1].deliveryShare).toBe(3000);
    expect(items[0].voucherShare).toBe(2100);
    expect(items[1].voucherShare).toBe(900);
    expect(items.reduce((a, x) => a + x.paid, 0)).toBe(order.paidTotal);
  });

  it('gives the rounding remainder to the last item', () => {
    const { items } = buildOrder(parsed({
      subtotal: 300, deliveryFee: 100, voucher: 0, paidTotal: 400,
      items: [1, 2, 3].map((n) => ({ name: String(n), variant: '', qty: 1, unitPrice: 100, status: '', imageUrl: '' }))
    }));
    expect(items.map((x) => x.deliveryShare)).toEqual([33, 33, 34]);
  });

  it('leaves out cancelled items and gives them no share', () => {
    const p = parsed();
    p.items[1].status = 'cancelled';
    const { items } = buildOrder(p);
    expect(items[1].paid).toBe(0);
    expect(items[0].deliveryShare).toBe(10000);
    expect(items[0].voucherShare).toBe(3000);
  });

  it("treats an unexplained gap to Daraz's total as a discount", () => {
    const { order } = buildOrder(parsed({ voucher: 0, paidTotal: 105000 }));
    expect(order.totalsMatched).toBe(false);
    expect(order.voucher).toBe(5000);
  });

  it('re-reads new, recent and unsettled orders only', () => {
    const now = new Date('2026-12-09T12:00:00');
    const v = 99;
    expect(needsRead(undefined, 30, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-12-01', statuses: ['delivered'], parser: v }, 30, now)).toBe(true); // recent: could be returned
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['delivered'], parser: v }, 30, now)).toBe(false); // old and done
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['in progress'], parser: v }, 30, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['refund pending'], parser: v }, 30, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['refunded', 'cancelled'], parser: v }, 30, now)).toBe(false);
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['delivered', 'unpaid'], parser: v }, 30, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-06-01', statuses: [''], parser: v }, 30, now)).toBe(true); // no status found
  });
});

describe('parser version', () => {
  it('with no recent window, a completed order already in the report is never re-read', () => {
    const now = new Date('2026-12-09T12:00:00');
    expect(needsRead({ placedAt: '2026-12-08', statuses: ['delivered'], parser: 99 }, 0, now)).toBe(false);
    expect(needsRead({ placedAt: '2026-12-08', statuses: ['in progress'], parser: 99 }, 0, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-12-08', statuses: ['refund pending'], parser: 99 }, 0, now)).toBe(true);
  });

  it('re-reads orders read by an older parser', () => {
    const now = new Date('2026-12-09T12:00:00');
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['delivered'], parser: 0 }, 30, now)).toBe(true);
    expect(needsRead({ placedAt: '2026-06-01', statuses: ['delivered'], parser: 99 }, 30, now)).toBe(false);
  });
});

describe('items without a status of their own', () => {
  it("don't take the page-wide status in a mixed order (it reads \"cancelled\" from a neighbour)", () => {
    const { items } = buildOrder(
      parsed({
        status: 'cancelled',
        items: [
          { name: 'A', variant: '', qty: 1, unitPrice: 100000, status: 'cancelled', imageUrl: '' },
          { name: 'B', variant: '', qty: 1, unitPrice: 100000, status: '', imageUrl: '' }
        ]
      })
    );
    expect(items[1].status).toBe('');
  });

  it('use the page-wide status when no item has one', () => {
    const { items } = buildOrder(
      parsed({
        status: 'delivered',
        items: [
          { name: 'A', variant: '', qty: 1, unitPrice: 100000, status: '', imageUrl: '' },
          { name: 'B', variant: '', qty: 1, unitPrice: 100000, status: '', imageUrl: '' }
        ]
      })
    );
    expect(items.map((x) => x.status)).toEqual(['delivered', 'delivered']);
  });
});
