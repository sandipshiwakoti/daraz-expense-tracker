import Dexie, { type EntityTable } from 'dexie';
import type { Item, Order, ScanState } from './types';

/**
 * IndexedDB lives on the extension's origin, so only extension pages
 * (background, popup, side panel) open it. The content script runs on
 * Daraz's origin and goes through the background for reads and writes.
 */
export const db = new Dexie('daraz-expense-tracker') as Dexie & {
  orders: EntityTable<Order, 'orderNo'>;
  items: EntityTable<Item, 'id'>;
  scanState: EntityTable<ScanState, 'id'>;
  /** Orders read by the scan in progress; they replace the report when it finishes. */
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

/** Saves an order read by the running scan, without touching the report. */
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

/** The scan finished: its orders become the report, all at once. */
export async function commitStage() {
  await db.transaction('rw', [db.orders, db.items, db.stagedOrders, db.stagedItems], async () => {
    const [orders, items] = await Promise.all([db.stagedOrders.toArray(), db.stagedItems.toArray()]);
    await db.orders.clear();
    await db.items.clear();
    await db.orders.bulkPut(orders);
    await db.items.bulkPut(items);
    await db.stagedOrders.clear();
    await db.stagedItems.clear();
  });
}

export async function saveOrder(order: Order, items: Item[]) {
  await db.transaction('rw', db.orders, db.items, async () => {
    await db.items.where('orderNo').equals(order.orderNo).delete();
    await db.orders.put(order);
    await db.items.bulkPut(items);
  });
}

export async function deleteOrder(orderNo: string) {
  await db.transaction('rw', db.orders, db.items, async () => {
    await db.items.where('orderNo').equals(orderNo).delete();
    await db.orders.delete(orderNo);
  });
}

/** Clear report: every order, item and scan position. */
export async function clearAll() {
  await db.transaction('rw', [db.orders, db.items, db.scanState, db.stagedOrders, db.stagedItems], async () => {
    await db.items.clear();
    await db.orders.clear();
    await db.scanState.clear();
    await db.stagedOrders.clear();
    await db.stagedItems.clear();
  });
}

export const getScanState = async () => (await db.scanState.get('current')) ?? null;

export async function lastScanAt(): Promise<number | null> {
  const s = await getScanState();
  if (s?.finishedAt) return s.finishedAt;
  const latest = await db.orders.orderBy('scannedAt').last();
  return latest?.scannedAt ?? null;
}
