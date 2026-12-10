import { TIMING } from '@/lib/config';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { byDarazOrder, keptItems } from '@/lib/report';
import { isCounted } from '@/lib/spend';
import type { Item, Report, ScanStart, ScanState } from '@/lib/types';
import { useEffect, useState } from 'react';
import { setMoneyRegion } from '@/lib/money';
import { DEFAULT_REGION, isOrdersList, regionById, regionOfUrl, type Region } from '@/lib/regions';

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

/** A scan is reading orders right now: not finished, not paused, and saved an order recently. */
export const scanRunning = (scan: ScanState | null) =>
  !!scan &&
  !scan.finishedAt &&
  !scan.pausedAt &&
  Date.now() - (scan.lastActiveAt ?? scan.startedAt) < (scan.lastActiveAt ? TIMING.scanIdleMs : TIMING.scanRunningWindow);

/** A scan that was paused, or left mid-way (tab closed, browser quit), and can be continued. */
export const scanPaused = (scan: ScanState | null): scan is ScanState => !!scan && !scan.finishedAt && scan.orderQueue.length > 0 && !scanRunning(scan);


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
  const running = scanRunning(scan);
  const paused = scanPaused(scan) ? scan : null;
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
    start: (mode: ScanStart) => send({ type: 'scan:start', mode }),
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
