import { describe, expect, it } from 'vitest';
import { classifyStatus } from '../lib/status';
import { buildOrder } from '../lib/spend';

const cases: [string, string, boolean][] = [
  // text on the row,                                   key,                     counted
  ['Delivered', 'delivered', true],
  ['Completed', 'delivered', true],
  ['Order completed | Received', 'delivered', true],
  ['Picked up from pickup point', 'delivered', true],
  ['Top-up successful', 'delivered', true],
  ['Delivered | Return cancelled', 'delivered', true],
  ['Delivered | Return request rejected', 'delivered', true],
  ['Delivered | Refund request has been declined', 'delivered', true],
  ['Delivered | Return withdrawn', 'delivered', true],
  ['Delivered | 7 days free return | Refund policy', 'delivered', true],
  ['Delivered | Partial refund of Rs. 200', 'partially refunded', true],
  ['Delivered | Your refund has been approved', 'refunded', false],
  ['Delivered | Refunded', 'refunded', false],
  ['Refund successful', 'refunded', false],
  ['Refund credited to your wallet', 'refunded', false],
  ['Returned', 'returned', false],
  ['Return successful', 'returned', false],
  ['Delivered | Return requested', 'refund pending', false],
  ['Delivered | Refund in progress', 'refund pending', false],
  ['Refund pending', 'refund pending', false],
  ['Return request submitted', 'refund pending', false],
  ['Awaiting refund', 'refund pending', false],
  ['Cancelled', 'cancelled', false],
  ['Canceled by seller', 'cancelled', false],
  ['Cancellation successful', 'cancelled', false],
  ['Cancellation requested', 'cancellation pending', false],
  ['Cancellation rejected | Shipped', 'in progress', false],
  ['Delivery failed', 'delivery failed', false],
  ['Returned to seller', 'delivery failed', false],
  ['Package lost in transit', 'delivery failed', false],
  ['Unpaid', 'unpaid', false],
  ['Awaiting payment', 'unpaid', false],
  ['To pay', 'unpaid', false],
  ['Payment completed | Processing', 'in progress', false],
  ['Payment successful | Shipped', 'in progress', false],
  ['Shipped', 'in progress', false],
  ['Out for delivery', 'in progress', false],
  ['To receive', 'in progress', false],
  ['Ready for pickup', 'in progress', false],
  ['Pre-order', 'in progress', false],
  ['', '', false],
  // old saved statuses classify the same way
  ['refund requested', 'refund pending', false],
  ['return requested', 'refund pending', false],
  ['refunded', 'refunded', false],
  ['delivered', 'delivered', true]
];

describe('every Daraz status case', () => {
  it.each(cases)('%s', (text, key, counted) => {
    const s = classifyStatus(text);
    expect(s.key).toBe(key);
    expect(s.counted).toBe(counted);
  });

  it('every status the scanner saves reads back as itself', () => {
    const keys = ['delivered', 'partially refunded', 'refunded', 'returned', 'refund pending', 'cancelled', 'cancellation pending', 'delivery failed', 'unpaid', 'in progress'] as const;
    for (const key of keys) expect(classifyStatus(key).key, key).toBe(key);
    expect(classifyStatus('in progress').reason).toBe('Not delivered yet');
  });

  it('gives every left-out item a reason', () => {
    expect(classifyStatus('Refund pending').reason).toBe('Refund in progress');
    expect(classifyStatus('Shipped').reason).toBe('Not delivered yet');
    expect(classifyStatus('').reason).toBe('No status found');
  });
});

describe('partial refund', () => {
  it('keeps the item and takes the refund off what it cost', () => {
    const { items } = buildOrder({
      orderNo: '1', placedAt: '2026-11-02', status: '', subtotal: 100000, deliveryFee: 10000, voucher: 0, paidTotal: 110000,
      items: [{ name: 'Rice cooker', variant: '', qty: 1, unitPrice: 100000, status: 'partially refunded', imageUrl: '', refund: 20000 }]
    });
    expect(items[0].paid).toBe(90000);
    expect(items[0].refund).toBe(20000);
  });
});
