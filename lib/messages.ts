import type { KnownOrder } from './spend';
import type { Item, OrderPreview, ParsedOrder, ReadTick, ScanMode, ScanStart } from './types';

/** Content script → background */
export type ToBackground =
  | { type: 'scan:base' }
  | { type: 'scan:known'; orderNos: string[]; reportId: string }
  | { type: 'scan:setQueue'; orderQueue: string[]; listOrder: string[]; mode: ScanMode; baseReportId: string | null; region: string; listComplete: boolean; previews: Record<string, OrderPreview[]> }
  | { type: 'scan:saveOrder'; parsed: ParsedOrder; position: number; requestedNo: string }
  | { type: 'scan:finish' }
  | { type: 'scan:pause' }
  /** Heartbeat while a scan runs; 'scan:ended' when it stops for any reason. */
  | { type: 'scan:alive' }
  | { type: 'scan:ended' }
  | { type: 'scan:resumeState' }
  | { type: 'scan:resumed' }
  /** Also from the popup and side panel ("Discard"). */
  | { type: 'scan:discard' }
  | { type: 'scan:checkToken'; token: string }
  | { type: 'report:get'; reportId?: string }
  | { type: 'panel:open' }
  /** Popup or side panel → background */
  | { type: 'scan:start'; mode: ScanStart }
  | { type: 'report:delete'; id: string }
  | { type: 'report:deleteAll' };

/** Background → content script */
export type ToContent = { type: 'scan:begin'; mode: ScanStart };

/** The report an Update scan would refresh: the latest one. */
export interface ScanBase {
  reportId: string | null;
  region: string | null;
  /** The report covers the whole order list, so an Update may stop early. */
  listComplete: boolean;
}

export interface KnownOrders {
  known: Record<string, KnownOrder>;
}

export interface SavedOrder {
  items: Item[];
}

/** A paused scan to carry on: where it got to, and what it has read. */
export interface ResumeState {
  orderQueue: string[];
  position: number;
  mode: ScanMode;
  region: string;
  read: ReadTick[];
  /** Product names and photos of the orders still to read. */
  previews: Record<string, OrderPreview[]>;
  /** Items read so far, for the receipt. */
  items: Item[];
}

export interface StartResult {
  ok: boolean;
  reason?: 'not-orders-page' | 'running-elsewhere';
}

export interface ReportData {
  items: Item[];
}

export const send = <R>(msg: ToBackground): Promise<R> => chrome.runtime.sendMessage(msg);
