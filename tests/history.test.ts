import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { allReports, clearAll, commitStage, deleteReport, latestReport, reportItems, stageOrder } from '../lib/db';
import type { Item, Order } from '../lib/types';

const order = (orderNo: string, placedAt = '2026-11-01'): Order => ({
  orderNo, placedAt, status: '', subtotal: 1000, deliveryFee: 0, voucher: 0, paidTotal: 1000, itemCount: 1, scannedAt: 0, totalsMatched: true
});
const item = (orderNo: string, status = 'delivered', paid = 1000): Item => ({
  id: `${orderNo}-0`, orderNo, placedAt: '2026-11-01', name: `Thing ${orderNo}`, variant: '', qty: 1, unitPrice: paid,
  deliveryShare: 0, voucherShare: 0, paid, status, imageUrl: ''
});
const stage = (no: string, status = 'delivered', paid = 1000) => stageOrder(order(no), [item(no, status, paid)]);
const tick = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => clearAll());

describe('report history', () => {
  it('a full scan makes a new report and keeps the old one in history', async () => {
    await stage('A');
    await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['A'] });
    await tick();
    await stage('B');
    await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['B'] });
    const reports = await allReports();
    expect(reports).toHaveLength(2);
    expect((await reportItems(reports[0].id)).map((x) => x.orderNo)).toEqual(['B']);
    expect((await reportItems(reports[1].id)).map((x) => x.orderNo)).toEqual(['A']);
  });

  it('an update refreshes the latest report: re-read orders replaced, the rest carried over, new ones on top', async () => {
    for (const [no, st] of [['B', 'in progress'], ['C', 'delivered'], ['D', 'delivered']] as const) await stage(no, st);
    const id = await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['B', 'C', 'D'] });

    // Update: a new order A, and B is now delivered; the list read stopped after B.
    await stage('A');
    await stage('B', 'delivered', 1200);
    const same = await commitStage({ mode: 'update', baseReportId: id, region: 'np', listOrder: ['A', 'B'] });
    expect(same).toBe(id);

    const items = await reportItems(id);
    const byNo = Object.fromEntries(items.map((x) => [x.orderNo, x]));
    expect(Object.keys(byNo).sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(byNo.B.status).toBe('delivered');
    expect(byNo.B.paid).toBe(1200);
    // Daraz's order: the list just read, then the carried-over ones in their old order.
    expect(['A', 'B', 'C', 'D'].map((no) => byNo[no].listPos)).toEqual([0, 1, 2, 3]);

    const r = await latestReport();
    expect(r!.updates).toBe(1);
    expect(r!.totalPaid).toBe(1000 + 1200 + 1000 + 1000);
    expect(await allReports()).toHaveLength(1);
  });

  it('remembers whether the whole order list was read', async () => {
    await stage('A');
    const id = await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['A'], listComplete: false });
    expect((await latestReport())!.listComplete).toBe(false);
    await stage('B');
    await commitStage({ mode: 'update', baseReportId: id, region: 'np', listOrder: ['A', 'B'], listComplete: true });
    expect((await latestReport())!.listComplete).toBe(true);
  });

  it('deletes one report or all of them', async () => {
    await stage('A');
    const a = await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['A'] });
    await tick();
    await stage('B');
    await commitStage({ mode: 'full', baseReportId: null, region: 'np', listOrder: ['B'] });
    await deleteReport(a);
    expect(await allReports()).toHaveLength(1);
    expect(await reportItems(a)).toEqual([]);
    await clearAll();
    expect(await allReports()).toEqual([]);
  });
});
