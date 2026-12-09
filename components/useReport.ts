import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { byDarazOrder, keptItems } from '@/lib/report';
import { isCounted } from '@/lib/spend';
import type { Item, ScanState } from '@/lib/types';
import { useEffect, useState } from 'react';
import { setMoneyRegion } from '@/lib/money';
import { DEFAULT_REGION, isOrdersList, regionById, type Region } from '@/lib/regions';

/** Opens "How it works & privacy" in a new tab. */
export const openPrivacy = () => chrome.tabs.create({ url: chrome.runtime.getURL('/privacy.html' as never) });

export interface ReportState {
  loading: boolean;
  items: Item[];
  /** Items seen but not counted (cancelled, refund in progress, on the way…), in Daraz's order. */
  leftOut: Item[];
  scan: ScanState | null;
  lastScanAt: number | null;
  /** The Daraz country this report was scanned from; null before any scan. */
  region: Region | null;
}

/** Live view of stored spend for extension pages; updates while a scan writes. */
export function useReport(): ReportState {
  const data = useLiveQuery(async () => {
    const [items, scan, latest] = await Promise.all([
      db.items.toArray(),
      db.scanState.get('current'),
      db.orders.orderBy('scannedAt').last()
    ]);
    // Amounts show in the currency of the country this report was scanned from.
    // Reports from before regions existed are Nepal's.
    const region = items.length ? regionById(items[0].region) ?? DEFAULT_REGION : null;
    setMoneyRegion(region ?? DEFAULT_REGION);
    return { items: keptItems(items), leftOut: items.filter((x) => !isCounted(x.status)).sort(byDarazOrder), scan: scan ?? null, lastScanAt: scan?.finishedAt ?? latest?.scannedAt ?? null, region };
  }, []);
  return data ? { loading: false, ...data } : { loading: true, items: [], leftOut: [], scan: null, lastScanAt: null, region: null };
}

export const send = (msg: { type: 'scan:start' }) => chrome.runtime.sendMessage(msg);

/** A scan started recently and hasn't finished (stopped scans are deleted). */
export const scanRunning = (scan: ScanState | null) =>
  !!scan && !scan.finishedAt && Date.now() - scan.startedAt < 30 * 60 * 1000;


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
