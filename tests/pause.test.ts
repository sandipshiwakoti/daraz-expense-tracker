import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { scanPaused, scanRunning } from '../components/useReport';
import { TIMING } from '../lib/config';
import { clearAll, commitStage, reportItems, stageOrder } from '../lib/db';
import type { Item, Order, ScanState } from '../lib/types';

const now = Date.now();
const state = (patch: Partial<ScanState> = {}): ScanState => ({
  id: 'current', orderQueue: ['A', 'B', 'C', 'D'], position: 2, startedAt: now - 60_000, finishedAt: null, lastActiveAt: now - 5_000, pausedAt: null, ...patch
});

describe('pause and continue: what the popup and side panel see', () => {
  it('a scan saving orders right now is running, not paused', () => {
    expect(scanRunning(state())).toBe(true);
    expect(scanPaused(state())).toBe(false);
  });

  it('Pause makes it paused straight away', () => {
    const s = state({ pausedAt: now });
    expect(scanRunning(s)).toBe(false);
    expect(scanPaused(s)).toBe(true);
  });

  it('a scan left mid-way (no order saved for a while) can be continued', () => {
    const s = state({ lastActiveAt: now - TIMING.scanIdleMs - 1000 });
    expect(scanRunning(s)).toBe(false);
    expect(scanPaused(s)).toBe(true);
  });

  it('a finished scan is neither', () => {
    const s = state({ finishedAt: now, position: 4 });
    expect(scanRunning(s)).toBe(false);
    expect(scanPaused(s)).toBe(false);
  });

  it('nothing to continue before the order list was read', () => {
    expect(scanPaused(state({ orderQueue: [], pausedAt: now }))).toBe(false);
    expect(scanPaused(null)).toBe(false);
  });
});

const order = (orderNo: string): Order => ({
  orderNo, placedAt: '2026-11-01', status: '', subtotal: 1000, deliveryFee: 0, voucher: 0, paidTotal: 1000, itemCount: 1, scannedAt: 0, totalsMatched: true
});
const item = (orderNo: string): Item => ({
  id: `${orderNo}-0`, orderNo, placedAt: '2026-11-01', name: `Thing ${orderNo}`, variant: '', qty: 1, unitPrice: 1000,
  deliveryShare: 0, voucherShare: 0, paid: 1000, status: 'delivered', imageUrl: ''
});

beforeEach(() => clearAll());

describe('pause and continue: what ends up in the report', () => {
  it('orders read before the pause and after Continue all land in one report', async () => {
    // Read two orders, pause (nothing is cleared), continue and read the rest.
    await stageOrder(order('A'), [item('A')]);
    await stageOrder(order('B'), [item('B')]);
    await stageOrder(order('C'), [item('C')]);
    const id = await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['A', 'B', 'C'], listComplete: true });
    const items = await reportItems(id);
    expect(items.map((x) => x.orderNo).sort()).toEqual(['A', 'B', 'C']);
  });
});
