import { describe, expect, it } from 'vitest';
import { durationText, tipsFor } from '../lib/insights';
import type { Item } from '../lib/types';

const item = (orderNo: string, name: string, voucher = 0): Item => ({
  id: `${orderNo}-0`, orderNo, placedAt: '2026-11-01', name, variant: '', qty: 1, unitPrice: 50000,
  deliveryShare: 10000, voucherShare: voucher, paid: 60000 - voucher, status: 'delivered', imageUrl: ''
});

describe('tips while you wait', () => {
  it('has general tips before anything is read, with no figures', () => {
    const tips = tipsFor([], 7);
    expect(tips.length).toBeGreaterThan(10);
    expect(tips.every((t) => !/Rs\s?\d|৳/.test(t.text))).toBe(true);
    expect(tips.some((t) => t.kind === 'Based on your orders')).toBe(false);
  });

  it('adds tips that fit how this person shops, still without figures', () => {
    const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((o, i) => item(o, i < 2 ? 'Shoe washing bag' : `Thing ${o}`));
    const tips = tipsFor(items, 7);
    const personal = tips.filter((t) => t.kind === 'Based on your orders').map((t) => t.text).join(' ');
    expect(personal).toContain('just one item');
    expect(personal).toContain('rarely use vouchers');
    expect(personal).toContain('again and again');
    expect(tips.every((t) => !/\d/.test(t.text) || /3 months/.test(t.text))).toBe(true);
    // Personal tips come early, not buried at the end.
    expect(tips.slice(0, 4).some((t) => t.kind === 'Based on your orders')).toBe(true);
  });

  it('writes durations people can read', () => {
    expect(durationText(30_000)).toBe('less than a minute');
    expect(durationText(95 * 3800)).toBe('about 6 min');
    expect(durationText(1200 * 3800)).toBe('about 1 h 16 min');
  });
});
