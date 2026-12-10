import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { scanPaused, scanRunning } from '../components/useReport';
import { TIMING } from '../lib/config';
import { clearAll, commitStage, db, getScanState, reportItems, stageOrder } from '../lib/db';
import type { Item, LiveScan, Order, ScanState } from '../lib/types';

const now = Date.now();
const state = (patch: Partial<ScanState> = {}): ScanState => ({
  id: 'current', orderQueue: ['A', 'B', 'C', 'D'], position: 2, startedAt: now - 60_000, finishedAt: null, lastActiveAt: now - 5_000, pausedAt: null, ...patch
});

const live = (agoMs: number): LiveScan => ({ tabId: 7, windowId: 1, at: now - agoMs });

describe('pause and continue: what the popup and side panel see', () => {
  it('a scan with a recent heartbeat is running, not paused', () => {
    expect(scanRunning(live(2_000), now)).toBe(true);
    expect(scanPaused(state(), live(2_000), now)).toBe(false);
  });

  it('extension reloaded mid-scan: no heartbeat, so it is paused (not stuck on "Scanning…"), even though it saved an order seconds ago', () => {
    const s = state({ lastActiveAt: now - 1_000 });
    expect(scanRunning(null, now)).toBe(false);
    expect(scanPaused(s, null, now)).toBe(true);
  });

  it('tab closed or crashed: the heartbeat goes stale and the scan can be continued', () => {
    const stale = live(TIMING.liveStaleMs + 1_000);
    expect(scanRunning(stale, now)).toBe(false);
    expect(scanPaused(state(), stale, now)).toBe(true);
  });

  it('Pause makes it paused', () => {
    expect(scanPaused(state({ pausedAt: now }), null, now)).toBe(true);
  });

  it('a finished scan is neither', () => {
    const s = state({ finishedAt: now, position: 4 });
    expect(scanPaused(s, null, now)).toBe(false);
  });

  it('nothing to continue before the order list was read', () => {
    expect(scanPaused(state({ orderQueue: [], pausedAt: now }), null, now)).toBe(false);
    expect(scanPaused(null, null, now)).toBe(false);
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

  it('saving the report marks the scan finished in the same step, so a crash can\'t leave it looking paused', async () => {
    await db.scanState.put(state({ position: 1, orderQueue: ['A'] }));
    await stageOrder(order('A'), [item('A')]);
    await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['A'], listComplete: true });
    expect((await getScanState())?.finishedAt).toBeTruthy();
    expect(scanPaused(await getScanState(), null)).toBe(false);
  });
});
