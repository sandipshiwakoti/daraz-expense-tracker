import Dexie, { type EntityTable, type Table } from 'dexie';
import { isCounted } from './spend';
import type { Item, Order, Report, ScanMode, ScanState, StoredItem, StoredOrder } from './types';

/**
 * IndexedDB lives on the extension's origin, so only extension pages
 * (background, popup, side panel) open it. The content script runs on
 * Daraz's origin and goes through the background for reads and writes.
 *
 * Reports: each full scan makes a report; Update scans refresh the latest
 * one in place. Older reports stay as history until deleted.
 */
export const db = new Dexie('daraz-expense-tracker') as Dexie & {
  reports: EntityTable<Report, 'id'>;
  reportOrders: Table<StoredOrder, [string, string]>;
  reportItems: Table<StoredItem, [string, string]>;
  scanState: EntityTable<ScanState, 'id'>;
  /** Orders read by the scan in progress; they reach a report only when it finishes. */
  stagedOrders: EntityTable<Order, 'orderNo'>;
  stagedItems: EntityTable<Item, 'id'>;
};

db.version(1).stores({
  orders: '&orderNo, placedAt, scannedAt',
  items: '&id, orderNo, placedAt',
  scanState: '&id'
});
db.version(2).stores({
  stagedOrders: '&orderNo',
  stagedItems: '&id, orderNo'
});
// Reports with history. The single report from before becomes the first one.
db.version(3)
  .stores({
    reports: '&id, createdAt',
    reportOrders: '&[reportId+orderNo], reportId',
    reportItems: '&[reportId+id], reportId, [reportId+orderNo]'
  })
  .upgrade(async (tx) => {
    const orders = (await tx.table('orders').toArray()) as Order[];
    if (!orders.length) return;
    const items = (await tx.table('items').toArray()) as Item[];
    const at = Math.max(...orders.map((o) => o.scannedAt || 0)) || Date.now();
    const id = `r${at}`;
    await tx.table('reportOrders').bulkPut(orders.map((o) => ({ ...o, reportId: id })));
    await tx.table('reportItems').bulkPut(items.map((x) => ({ ...x, reportId: id })));
    await tx.table('reports').put(summarize(id, at, at, items[0]?.region ?? 'np', items, 0));
  });
db.version(4).stores({ orders: null, items: null });

/** A report's row: its totals, so history lists without loading every order. */
function summarize(id: string, createdAt: number, updatedAt: number, region: string, items: Item[], updates: number): Report {
  const counted = items.filter((x) => isCounted(x.status));
  return {
    id,
    createdAt,
    updatedAt,
    region,
    orderCount: new Set(counted.map((x) => x.orderNo)).size,
    itemCount: counted.length,
    totalPaid: counted.reduce((a, x) => a + x.paid, 0),
    updates
  };
}

// ---------- Reading ----------

export const latestReport = async () => (await db.reports.orderBy('createdAt').last()) ?? null;
export const allReports = async () => (await db.reports.orderBy('createdAt').reverse().toArray()) as Report[];
export const reportItems = (reportId: string) => db.reportItems.where('reportId').equals(reportId).toArray();
export const reportOrders = (reportId: string) => db.reportOrders.where('reportId').equals(reportId).toArray();

// ---------- The scan in progress ----------

/** Saves an order read by the running scan, without touching any report. */
export async function stageOrder(order: Order, items: Item[], replaces?: string) {
  await db.transaction('rw', db.stagedOrders, db.stagedItems, async () => {
    for (const no of new Set([order.orderNo, replaces].filter(Boolean) as string[])) {
      await db.stagedItems.where('orderNo').equals(no).delete();
      await db.stagedOrders.delete(no);
    }
    await db.stagedOrders.put(order);
    await db.stagedItems.bulkPut(items);
  });
}

export async function clearStage() {
  await db.transaction('rw', db.stagedOrders, db.stagedItems, async () => {
    await db.stagedOrders.clear();
    await db.stagedItems.clear();
  });
}

const withoutReportId = <T extends { reportId?: string }>(x: T): Omit<T, 'reportId'> => {
  const { reportId: _ignored, ...rest } = x;
  void _ignored;
  return rest;
};

/**
 * The scan finished. A full scan becomes a new report (the previous one stays
 * in history). An update refreshes the report it started from: orders it
 * re-read replace the old copies, everything else is carried over, and list
 * positions follow Daraz's list as just read.
 */
export async function commitStage(opts: { mode: ScanMode; baseReportId: string | null; region: string; listOrder: string[]; listComplete?: boolean }): Promise<string> {
  return db.transaction('rw', [db.reports, db.reportOrders, db.reportItems, db.stagedOrders, db.stagedItems, db.scanState], async () => {
    const [stOrders, stItems] = await Promise.all([db.stagedOrders.toArray(), db.stagedItems.toArray()]);
    const now = Date.now();
    const base = opts.mode === 'update' && opts.baseReportId ? await db.reports.get(opts.baseReportId) : undefined;
    const id = base ? base.id : `r${now}`;

    let orders: Order[] = stOrders;
    let items: Item[] = stItems;
    if (base) {
      const reRead = new Set(stOrders.map((o) => o.orderNo));
      const [oldOrders, oldItems] = await Promise.all([reportOrders(base.id), reportItems(base.id)]);
      orders = [...oldOrders.filter((o) => !reRead.has(o.orderNo)).map(withoutReportId), ...stOrders];
      items = [...oldItems.filter((x) => !reRead.has(x.orderNo)).map(withoutReportId), ...stItems];
    }

    // Positions: orders in the list just read come first, in its order;
    // older ones (beyond where an update stopped) keep their order after them.
    const pos = new Map(opts.listOrder.map((no, i) => [no, i]));
    orders
      .filter((o) => !pos.has(o.orderNo))
      .sort((a, b) => (a.listPos ?? 1e9) - (b.listPos ?? 1e9))
      .forEach((o, i) => pos.set(o.orderNo, opts.listOrder.length + i));
    orders = orders.map((o) => ({ ...o, listPos: pos.get(o.orderNo) ?? o.listPos }));
    items = items.map((x) => ({ ...x, listPos: pos.get(x.orderNo) ?? x.listPos }));

    await db.reportOrders.where('reportId').equals(id).delete();
    await db.reportItems.where('reportId').equals(id).delete();
    await db.reportOrders.bulkPut(orders.map((o) => ({ ...o, reportId: id })));
    await db.reportItems.bulkPut(items.map((x) => ({ ...x, reportId: id })));
    await db.reports.put({ ...summarize(id, base?.createdAt ?? now, now, opts.region, items, base ? base.updates + 1 : 0), listComplete: !!opts.listComplete });

    await db.stagedOrders.clear();
    await db.stagedItems.clear();
    // In the same transaction: the scan is finished exactly when its report is saved.
    await db.scanState.update('current', { finishedAt: now });
    return id;
  });
}

// ---------- Deleting ----------

export async function deleteReport(id: string) {
  await db.transaction('rw', [db.reports, db.reportOrders, db.reportItems], async () => {
    await db.reportOrders.where('reportId').equals(id).delete();
    await db.reportItems.where('reportId').equals(id).delete();
    await db.reports.delete(id);
  });
}

/** Every report, and anything left from a scan in progress. */
export async function clearAll() {
  await db.transaction('rw', [db.reports, db.reportOrders, db.reportItems, db.scanState, db.stagedOrders, db.stagedItems], async () => {
    await Promise.all([db.reports.clear(), db.reportOrders.clear(), db.reportItems.clear(), db.scanState.clear(), db.stagedOrders.clear(), db.stagedItems.clear()]);
  });
}

export const getScanState = async () => (await db.scanState.get('current')) ?? null;
