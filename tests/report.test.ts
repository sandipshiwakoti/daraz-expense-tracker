import { describe, expect, it } from 'vitest';
import { countText, inPeriod, last12Months, periodLabel, toCsv } from '../lib/report';
import type { Item } from '../lib/types';
import { redactForSharing } from '../lib/format';

const item = (placedAt: string, paid: number, orderNo = placedAt): Item => ({
  id: `${orderNo}-0`, orderNo, placedAt, name: 'Thing, "big"', variant: '', qty: 1,
  unitPrice: paid, deliveryShare: 0, voucherShare: 0, paid, status: 'delivered', imageUrl: ''
});

describe('report', () => {
  it('filters periods', () => {
    const now = new Date(2026, 11, 9);
    const xs = [item('2026-12-02', 1), item('2026-10-01', 1), item('2026-09-30', 1), item('2025-07-16', 1)];
    expect(inPeriod(xs, 'month', now)).toHaveLength(1);
    expect(inPeriod(xs, 'q', now)).toHaveLength(2);
    expect(inPeriod(xs, 'year', now)).toHaveLength(3);
    expect(inPeriod(xs, 'all', now)).toHaveLength(4);
    expect(inPeriod(xs, 'custom', now, { from: '2026-09-01', to: '2026-10-31' })).toHaveLength(2);
    expect(inPeriod(xs, 'custom', now, { from: '', to: '2025-12-31' })).toHaveLength(1);
  });

  it('labels periods', () => {
    const now = new Date(2026, 11, 9);
    expect(periodLabel('year', { from: '', to: '' }, now)).toBe('You paid in 2026');
    expect(periodLabel('custom', { from: '2026-01-01', to: '2026-03-31' }, now)).toBe('You paid from 1 Jan 2026 to 31 Mar 2026');
  });

  it('builds 12 month bars ending this month', () => {
    const bars = last12Months([item('2026-12-02', 500), item('2026-01-05', 200)], new Date(2026, 11, 9));
    expect(bars).toHaveLength(12);
    expect(bars[11]).toMatchObject({ name: 'December', total: 500, current: true });
    expect(bars[0]).toMatchObject({ name: 'January', total: 200 });
  });

  it('writes count text and CSV', () => {
    const xs = [item('2026-12-02', 500, 'a'), item('2026-01-05', 200, 'b')];
    expect(countText(xs)).toBe('2 items in 2 orders, Jan to Dec 2026');
    expect(toCsv(xs).split('\n')[1]).toBe('2026-12-02,a,"Thing, ""big""",,1,5.00,0.00,0.00,5.00');
  });
});

describe('CSV safety', () => {
  it("keeps product names that start with = + - @ as text, not formulas", () => {
    const x = { id: '1-0', orderNo: '1', placedAt: '2026-11-01', name: '=HYPERLINK("http://x","click")', variant: '+bad', qty: 1, unitPrice: 100, deliveryShare: 0, voucherShare: 0, paid: 100, status: 'delivered', imageUrl: '' };
    const line = toCsv([x]).split('\n')[1];
    expect(line).toContain(`"'=HYPERLINK(""http://x"",""click"")"`);
    expect(line).toContain("'+bad");
  });
});

describe('diagnostic details shared in bug reports', () => {
  it('hide order numbers, phone numbers and emails, but keep prices and dates', () => {
    const out = redactForSharing('Order #200000000000303 | Placed on 21 Dec 2024 | Rs. 345 | 9800000000 | someone.name@gmail.com | tradeOrderId=200000000000303');
    expect(out).toBe('Order #[number] | Placed on 21 Dec 2024 | Rs. 345 | [number] | [email] | tradeOrderId=[number]');
  });
});
