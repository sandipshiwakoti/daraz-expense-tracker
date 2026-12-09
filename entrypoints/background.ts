import { SCAN_HASH } from '@/lib/config';
import { isOrdersList } from '@/lib/regions';
import { clearAll, clearStage, commitStage, db, getScanState, stageOrder } from '@/lib/db';
import type { KnownOrders, ReportData, ResumeInfo, SavedOrder, ToBackground } from '@/lib/messages';
import { buildOrder } from '@/lib/spend';

export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((msg: ToBackground, sender, reply) => {
    handle(msg, sender).then(reply, (err) => reply({ error: String(err?.message || err) }));
    return true; // async reply
  });
});

async function handle(msg: ToBackground, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (msg.type) {
    case 'scan:start':
      return startScan();

    case 'scan:checkToken': {
      // Single use, and only for a minute.
      const { scanToken } = (await chrome.storage.session.get('scanToken')) as { scanToken?: { token: string; at: number } };
      await chrome.storage.session.remove('scanToken');
      const ok = !!scanToken && scanToken.token === msg.token && Date.now() - scanToken.at < 60_000;
      return { ok };
    }

    case 'scan:resumeInfo':
      return { state: await getScanState() } satisfies ResumeInfo;

    case 'scan:known': {
      const rows = await db.orders.bulkGet(msg.orderNos);
      const known: KnownOrders['known'] = {};
      rows.forEach((o) => {
        if (o) known[o.orderNo] = { placedAt: o.placedAt, status: o.status, parser: o.parser ?? 0 };
      });
      return { known } satisfies KnownOrders;
    }

    case 'scan:setQueue':
      // A new full scan: start an empty holding area. The report is untouched.
      await clearStage();
      await db.scanState.put({ id: 'current', orderQueue: msg.orderQueue, listOrder: msg.listOrder, position: 0, startedAt: Date.now(), finishedAt: null });
      return { ok: true };

    case 'scan:saveOrder': {
      const { order, items } = buildOrder(msg.parsed);
      const listOrder = (await getScanState())?.listOrder ?? [];
      const pos = listOrder.indexOf(msg.requestedNo);
      if (pos >= 0) {
        order.listPos = pos;
        items.forEach((x) => (x.listPos = pos));
      }
      // Held back until the scan finishes. Read under an item's number but the
      // page shows the real order number: replace any copy under the item's number.
      await stageOrder(order, items, msg.requestedNo);
      // Save the queue position after every order so a closed tab can resume.
      await db.scanState.update('current', { position: msg.position });
      return { items } satisfies SavedOrder;
    }

    case 'scan:finish':
      // All read: the new results replace the report in one step.
      await commitStage();
      await db.scanState.update('current', { finishedAt: Date.now() });
      return { ok: true };

    case 'scan:discard':
      // Stop: drop everything this scan read. The report is untouched.
      await clearStage();
      await db.scanState.delete('current');
      return { ok: true };

    case 'scan:staged':
      return { items: await db.stagedItems.toArray() } satisfies ReportData;

    case 'data:clear':
      await clearAll();
      return { ok: true };

    case 'report:get':
      return { items: await db.items.toArray() } satisfies ReportData;

    case 'panel:open': {
      // Must run straight from the click that sent this message.
      const windowId = sender.tab?.windowId;
      if (windowId == null) return { ok: false };
      try {
        await chrome.sidePanel.open({ windowId });
        return { ok: true };
      } catch {
        return { ok: false };
      }
    }
  }
}

/**
 * Scans the active tab, which must be Daraz's My Orders page; the popup and
 * side panel only offer Scan there.
 */
async function startScan() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || !tab.url || !isOrdersList(tab.url)) return { ok: false, reason: 'not-orders-page' };
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'scan:begin' });
  } catch {
    // Content script not there yet (tab opened before the extension loaded):
    // keep the user's own URL, add the start hash and reload.
    // A one-time code in the address: only a scan started here can run, not
    // one from a link someone else made.
    const token = crypto.randomUUID();
    await chrome.storage.session.set({ scanToken: { token, at: Date.now() } });
    await chrome.tabs.update(tab.id, { url: tab.url.split('#')[0] + SCAN_HASH + token });
    await chrome.tabs.reload(tab.id);
  }
  return { ok: true };
}
