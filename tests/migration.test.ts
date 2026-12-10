import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';

describe('upgrading from the single-report version', () => {
  it('turns the existing report into the first report in history', async () => {
    // The database as the previous version left it.
    const old = new Dexie('daraz-expense-tracker');
    old.version(1).stores({ orders: '&orderNo, placedAt, scannedAt', items: '&id, orderNo, placedAt', scanState: '&id' });
    old.version(2).stores({ stagedOrders: '&orderNo', stagedItems: '&id, orderNo' });
    await old.open();
    await old.table('orders').put({ orderNo: '200000000000202', placedAt: '2026-11-28', scannedAt: 1765000000000, listPos: 0 });
    await old.table('items').put({ id: '200000000000202-0', orderNo: '200000000000202', placedAt: '2026-11-28', name: 'Washing machine cover', qty: 1, unitPrice: 108800, deliveryShare: 0, voucherShare: 0, paid: 108800, status: 'delivered', imageUrl: '', region: 'np' });
    old.close();

    const { allReports, reportItems } = await import('../lib/db');
    const reports = await allReports();
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ region: 'np', orderCount: 1, itemCount: 1, totalPaid: 108800, createdAt: 1765000000000 });
    expect((await reportItems(reports[0].id)).map((x) => x.name)).toEqual(['Washing machine cover']);
  });
});
