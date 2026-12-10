import { TIMING } from '@/lib/config';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { byDarazOrder, keptItems } from '@/lib/report';
import { isCounted } from '@/lib/spend';
import type { Item, LiveScan, Report, ScanStart, ScanState } from '@/lib/types';
import type { StartResult } from '@/lib/messages';
import { useEffect, useState } from 'react';
import { setMoneyRegion } from '@/lib/money';
import { DEFAULT_REGION, isOrdersList, ORDER_PAGE_MATCHES, regionById, regionOfUrl, type Region } from '@/lib/regions';

/** Opens "How it works & privacy" in a new tab. */
export const openPrivacy = () => chrome.tabs.create({ url: chrome.runtime.getURL('/privacy.html' as never) });

export interface ReportState {
  loading: boolean;
  /** The report shown: the one asked for, else the latest. Null before any scan. */
  report: Report | null;
  /** Every report, newest first: the latest and its history. */
  reports: Report[];
  items: Item[];
  /** Items seen but not counted (cancelled, refund in progress, on the way…), in Daraz's order. */
  leftOut: Item[];
  scan: ScanState | null;
  lastScanAt: number | null;
  /** The Daraz country this report was scanned from; null before any scan. */
  region: Region | null;
}

const EMPTY: ReportState = { loading: true, report: null, reports: [], items: [], leftOut: [], scan: null, lastScanAt: null, region: null };

/**
 * Live view of a stored report for extension pages: the latest, or `reportId`
 * when looking at one from history. Updates when a scan finishes.
 */
export function useReport(reportId?: string | null): ReportState {
  const data = useLiveQuery(async () => {
    const [reports, scan] = await Promise.all([db.reports.orderBy('createdAt').reverse().toArray(), db.scanState.get('current')]);
    const report = (reportId && reports.find((r) => r.id === reportId)) || reports[0] || null;
    const items: Item[] = report ? await db.reportItems.where('reportId').equals(report.id).toArray() : [];
    // Amounts show in the currency of the country this report was scanned from.
    const region = report ? regionById(report.region) ?? DEFAULT_REGION : null;
    setMoneyRegion(region ?? DEFAULT_REGION);
    return {
      loading: false,
      report,
      reports,
      items: keptItems(items),
      leftOut: items.filter((x) => !isCounted(x.status)).sort(byDarazOrder),
      scan: scan ?? null,
      lastScanAt: report?.updatedAt ?? null,
      region
    };
  }, [reportId]);
  return data ?? EMPTY;
}

/** Starts a scan in the active My Orders tab: 'update' (new and changed orders), 'full', or 'resume' (carry on a paused one). */
export const send = (msg: { type: 'scan:start'; mode: ScanStart }) => chrome.runtime.sendMessage(msg);

/** Throws away a paused scan's progress. Reports are untouched. */
export const discardScan = () => chrome.runtime.sendMessage({ type: 'scan:discard' });

/** Deletes one report, or every report and history. */
export const deleteReport = (id: string) => chrome.runtime.sendMessage({ type: 'report:delete', id });
export const deleteAllReports = () => chrome.runtime.sendMessage({ type: 'report:deleteAll' });

/**
 * A scan is running only while its tab keeps sending a heartbeat. Chrome
 * clears the heartbeat on extension reload, update and browser restart, and
 * it goes stale within seconds if the tab closes or crashes, so a dead scan
 * never looks like it's running.
 */
export const scanRunning = (live: LiveScan | null, now = Date.now()) => !!live && now - live.at < TIMING.liveStaleMs;

/** A scan that was paused, or left mid-way (tab closed, browser quit, extension reloaded), and can be continued. */
export const scanPaused = (scan: ScanState | null, live: LiveScan | null, now = Date.now()): scan is ScanState =>
  !!scan && !scan.finishedAt && scan.orderQueue.length > 0 && !scanRunning(live, now);

/** The running scan's heartbeat, kept current (and re-checked every few seconds, so a stale one drops off). */
export function useLiveScan(): LiveScan | null {
  const [live, setLive] = useState<LiveScan | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    const read = () => chrome.storage.session.get('liveScan').then((r) => setLive((r.liveScan as LiveScan | undefined) ?? null), () => setLive(null));
    void read();
    const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => area === 'session' && 'liveScan' in changes && void read();
    chrome.storage.onChanged.addListener(onChanged);
    const t = setInterval(() => setTick((n) => n + 1), 5_000);
    return () => {
      chrome.storage.onChanged.removeListener(onChanged);
      clearInterval(t);
    };
  }, []);
  return live;
}


/**
 * Whether the extension may read the Daraz order sites. Chrome and Edge grant
 * this at install; Firefox users can switch it off per site, and then a scan
 * can't run. `request` asks again (it must come from a click).
 */
export function useHostAccess() {
  const [granted, setGranted] = useState(true);
  useEffect(() => {
    const check = () => void chrome.permissions.contains({ origins: ORDER_PAGE_MATCHES }).then(setGranted, () => setGranted(true));
    check();
    chrome.permissions.onAdded?.addListener(check);
    chrome.permissions.onRemoved?.addListener(check);
    return () => {
      chrome.permissions.onAdded?.removeListener(check);
      chrome.permissions.onRemoved?.removeListener(check);
    };
  }, []);
  const request = () => chrome.permissions.request({ origins: ORDER_PAGE_MATCHES }).then(setGranted, () => false);
  return { granted, request };
}

/**
 * Whether the active tab in this window is Daraz's My Orders page, the only
 * place a scan can run. Follows tab switches and page loads.
 */
export function useOrdersTab() {
  const [state, setState] = useState<{ ready: boolean; onOrders: boolean; tab: chrome.tabs.Tab | null }>({ ready: false, onOrders: false, tab: null });
  useEffect(() => {
    const check = async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      setState({ ready: true, onOrders: !!tab?.url && isOrdersList(tab.url), tab: tab ?? null });
    };
    void check();
    const onUpdated = (_id: number, info: { url?: string; status?: string }) => info.url || info.status === 'complete' ? void check() : undefined;
    const onActivated = () => void check();
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.windows.onFocusChanged.addListener(onActivated);
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.windows.onFocusChanged.removeListener(onActivated);
    };
  }, []);
  return state;
}

/**
 * Scan buttons, shared by the popup and side panel: a scan runs only on the
 * My Orders page in front, one at a time; Update needs the latest report to
 * be from the same Daraz country as that tab.
 */
export function useScanActions(latest: Report | null, scan: ScanState | null) {
  const ordersTab = useOrdersTab();
  const live = useLiveScan();
  const running = scanRunning(live);
  const paused = scanPaused(scan, live) ? scan : null;
  const tabRegion = regionOfUrl(ordersTab.tab?.url);
  const canScan = ordersTab.onOrders && !running;
  const canUpdate = !!latest && !!tabRegion && latest.region === tabRegion.id;
  return {
    ordersTab,
    running,
    tabRegion,
    canScan,
    canUpdate,
    /** Not on My Orders (and nothing running): the buttons explain where to go. */
    needOrdersPage: ordersTab.ready && !ordersTab.onOrders && !running,
    start: (mode: ScanStart) => send({ type: 'scan:start', mode }) as Promise<StartResult>,
    /** Brings the running scan's tab to the front. */
    show: async () => {
      if (!live) return;
      await chrome.tabs.update(live.tabId, { active: true }).catch(() => {});
      await chrome.windows.update(live.windowId, { focused: true }).catch(() => {});
    },
    /** A paused scan: how far it got, and whether it can continue from this tab (same Daraz country). */
    paused: paused
      ? {
          read: paused.position,
          total: paused.orderQueue.length,
          at: paused.pausedAt ?? paused.lastActiveAt ?? paused.startedAt,
          region: regionById(paused.region ?? '') ?? DEFAULT_REGION,
          canContinue: ordersTab.onOrders && !!tabRegion && tabRegion.id === (paused.region ?? '')
        }
      : null,
    discard: () => discardScan()
  };
}
