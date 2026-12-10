import { openReportPanel } from '@/lib/browser';
import { SCAN_HASH, TIMING } from '@/lib/config';
import { clearAll, clearStage, commitStage, db, deleteReport, getScanState, latestReport, reportItems, reportOrders, stageOrder } from '@/lib/db';
import type { KnownOrders, ReportData, ResumeState, SavedOrder, ScanBase, StartResult, ToBackground } from '@/lib/messages';
import { isOrdersList } from '@/lib/regions';
import { buildOrder, isCounted, type KnownOrder } from '@/lib/spend';
import type { LiveScan, ScanStart } from '@/lib/types';

export default defineBackground(() => {
  chrome.runtime.onMessage.addListener((msg: ToBackground, sender, reply) => {
    handle(msg, sender).then(reply, (err) => reply({ error: String(err?.message || err) }));
    return true; // async reply
  });
  // The scan's tab closed: it's no longer running (its progress stays, to continue later).
  chrome.tabs.onRemoved.addListener(async (tabId) => {
    if ((await getLive())?.tabId === tabId) await chrome.storage.session.remove('liveScan');
  });
});

/** The scan running right now, if its heartbeat is recent. Cleared by Chrome on extension reload, update and browser restart. */
async function getLive(): Promise<LiveScan | null> {
  const { liveScan } = (await chrome.storage.session.get('liveScan')) as { liveScan?: LiveScan };
  return liveScan && Date.now() - liveScan.at < TIMING.liveStaleMs ? liveScan : null;
}

async function handle(msg: ToBackground, sender: chrome.runtime.MessageSender): Promise<unknown> {
  switch (msg.type) {
    case 'scan:start':
      return startScan(msg.mode);

    case 'scan:alive':
      if (sender.tab?.id != null) await chrome.storage.session.set({ liveScan: { tabId: sender.tab.id, windowId: sender.tab.windowId, at: Date.now() } satisfies LiveScan });
      return { ok: true };

    case 'scan:ended': {
      const live = await getLive();
      if (!live || live.tabId === sender.tab?.id) await chrome.storage.session.remove('liveScan');
      return { ok: true };
    }

    case 'scan:checkToken': {
      // Single use, and only for a minute.
      const { scanToken } = (await chrome.storage.session.get('scanToken')) as { scanToken?: { token: string; at: number; mode: ScanStart } };
      await chrome.storage.session.remove('scanToken');
      const ok = !!scanToken && scanToken.token === msg.token && Date.now() - scanToken.at < TIMING.scanTokenTtl;
      return { ok, mode: ok ? scanToken!.mode : null };
    }

    case 'scan:base': {
      const r = await latestReport();
      return { reportId: r?.id ?? null, region: r?.region ?? null, listComplete: !!r?.listComplete } satisfies ScanBase;
    }

    case 'scan:known': {
      // What the report being updated already has for these orders.
      const want = new Set(msg.orderNos);
      const [orders, items] = await Promise.all([reportOrders(msg.reportId), reportItems(msg.reportId)]);
      const known: Record<string, KnownOrder> = {};
      for (const o of orders) if (want.has(o.orderNo)) known[o.orderNo] = { placedAt: o.placedAt, statuses: [], parser: o.parser ?? 0 };
      for (const x of items) known[x.orderNo]?.statuses.push(x.status);
      return { known } satisfies KnownOrders;
    }

    case 'scan:setQueue':
      // A scan is under way: start an empty holding area. Reports are untouched.
      await clearStage();
      await db.scanState.put({
        id: 'current',
        orderQueue: msg.orderQueue,
        listOrder: msg.listOrder,
        position: 0,
        startedAt: Date.now(),
        finishedAt: null,
        mode: msg.mode,
        baseReportId: msg.baseReportId,
        region: msg.region,
        listComplete: msg.listComplete,
        pausedAt: null,
        lastActiveAt: Date.now(),
        read: [],
        previews: msg.previews
      });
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
      // Progress, so a paused or abandoned scan can carry on from the next order.
      const read = [...((await getScanState())?.read ?? [])];
      read[msg.position - 1] = {
        orderNo: order.orderNo,
        paid: items.filter((x) => isCounted(x.status)).reduce((a, x) => a + x.paid, 0),
        month: Number(order.placedAt.slice(5, 7)) - 1
      };
      await db.scanState.update('current', { position: msg.position, lastActiveAt: Date.now(), read });
      return { items } satisfies SavedOrder;
    }

    case 'scan:finish': {
      // All read: a full scan becomes a new report; an update refreshes the one it started from.
      const st = await getScanState();
      // Saving the report and marking the scan finished happen together, so a
      // crash in between can't leave a finished scan looking paused.
      const reportId = await commitStage({
        mode: st?.mode ?? 'full',
        baseReportId: st?.baseReportId ?? null,
        region: st?.region ?? 'np',
        listOrder: st?.listOrder ?? [],
        listComplete: st?.listComplete
      });
      return { ok: true, reportId };
    }

    case 'scan:pause':
      // Pause: keep what's read and where the scan got to.
      await db.scanState.update('current', { pausedAt: Date.now() });
      return { ok: true };

    case 'scan:resumeState': {
      // A scan that was paused or left mid-way, with what it has read so far.
      const st = await getScanState();
      if (!st || st.finishedAt || !st.orderQueue.length) return null;
      // A paused "Check new orders" only holds the changed orders: without the
      // report it was updating, it can't make a whole report. Drop it.
      if (st.mode === 'update' && (!st.baseReportId || !(await db.reports.get(st.baseReportId)))) {
        await clearStage();
        await db.scanState.delete('current');
        return null;
      }
      return {
        orderQueue: st.orderQueue,
        position: st.position,
        mode: st.mode ?? 'full',
        region: st.region ?? 'np',
        read: st.read ?? [],
        previews: st.previews ?? {},
        items: (await db.stagedItems.toArray()).filter((x) => isCounted(x.status))
      } satisfies ResumeState;
    }

    case 'scan:resumed':
      await db.scanState.update('current', { pausedAt: null, lastActiveAt: Date.now() });
      return { ok: true };

    case 'scan:discard':
      // Discard a paused scan (or one stopped before reading any order): drop what it read. Reports are untouched.
      await clearStage();
      await db.scanState.delete('current');
      return { ok: true };

    case 'report:get': {
      const id = msg.reportId ?? (await latestReport())?.id;
      return { items: id ? await reportItems(id) : [] } satisfies ReportData;
    }

    // Not while a scan runs: it would save into a report that's gone, or
    // (Check new orders) save only the orders it re-read.
    case 'report:delete':
      if (await getLive()) return { ok: false, reason: 'scan-running' };
      await deleteReport(msg.id);
      return { ok: true };

    case 'report:deleteAll':
      if (await getLive()) return { ok: false, reason: 'scan-running' };
      await clearAll();
      return { ok: true };

    case 'panel:open': {
      // Must run straight from the click that sent this message. Firefox
      // doesn't count a message as a click, so there the page says to use the
      // extension's icon instead.
      const windowId = sender.tab?.windowId;
      if (windowId == null) return { ok: false };
      try {
        await openReportPanel(windowId);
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
async function startScan(mode: ScanStart): Promise<StartResult> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || !tab.url || !isOrdersList(tab.url)) return { ok: false, reason: 'not-orders-page' };
  // One scan at a time: a second one would replace the first one's progress.
  const live = await getLive();
  if (live && live.tabId !== tab.id) return { ok: false, reason: 'running-elsewhere' };
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'scan:begin', mode });
  } catch {
    // Content script not there yet (tab opened before the extension loaded):
    // keep the user's own URL, add the start code and reload. The one-time
    // code means only a scan started here can run, not one from a link.
    const token = crypto.randomUUID();
    await chrome.storage.session.set({ scanToken: { token, at: Date.now(), mode } });
    await chrome.tabs.update(tab.id, { url: tab.url.split('#')[0] + SCAN_HASH + token });
    await chrome.tabs.reload(tab.id);
  }
  return { ok: true };
}
