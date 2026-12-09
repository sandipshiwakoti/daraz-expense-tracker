import { describe, expect, it } from 'vitest';
import { durationText, insightsFor } from '../lib/insights';
import type { Item } from '../lib/types';

const item = (orderNo: string, name: string, placedAt: string, paid: number, delivery = 10000, voucher = 0): Item => ({
  id: `${orderNo}-0`, orderNo, placedAt, name, variant: '', qty: 1, unitPrice: paid - delivery + voucher,
  deliveryShare: delivery, voucherShare: voucher, paid, status: 'delivered', imageUrl: ''
});

describe('while you wait', () => {
  it('has something to say before anything is read', () => {
    expect(insightsFor([], { read: 0, total: 95 }).length).toBeGreaterThan(0);
  });

  it('tells the story of the orders read so far, with advice', () => {
    const items = [
      item('1', 'Shoe washing bag', '2026-11-28', 40000),
      item('2', 'Shoe washing bag', '2026-11-13', 30000, 10000, 5000),
      item('3', 'Rice cooker', '2026-11-04', 400000),
      item('4', 'Laundry bag', '2026-10-11', 60000)
    ];
    const kinds = insightsFor(items, { read: 50, total: 95 });
    const text = kinds.map((k) => `${k.kind}: ${k.text}`).join('\n');
    expect(text).toContain('So far: Rs 5,300 across 4 orders');
    expect(text).toContain('Vouchers have saved you Rs 50');
    expect(text).toContain('Priciest so far: Rice cooker, Rs 4,000');
    expect(text).toContain('Bought again: Shoe washing bag: 2 times');
    expect(text).toContain('Busiest month: November 2026, with 3 orders');
    expect(text).toContain('Tip: 4 of these orders had just one item; their delivery came to Rs 400');
    expect(text).toContain('Going back: Reached orders from October 2026');
    expect(text).toContain('Past halfway: 50 of 95');
  });

  it('writes durations people can read', () => {
    expect(durationText(30_000)).toBe('under a minute');
    expect(durationText(95 * 3800)).toBe('about 6 min');
    expect(durationText(400 * 3800)).toBe('about 25 min');
    expect(durationText(1200 * 3800)).toBe('about 1 h 16 min');
  });
});
