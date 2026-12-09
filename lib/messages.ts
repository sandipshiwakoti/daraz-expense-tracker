import type { KnownOrder } from './spend';
import type { Item, ParsedOrder, ScanMode } from './types';

/** Content script → background */
export type ToBackground =
  | { type: 'scan:base' }
  | { type: 'scan:known'; orderNos: string[]; reportId: string }
  | { type: 'scan:setQueue'; orderQueue: string[]; listOrder: string[]; mode: ScanMode; baseReportId: string | null; region: string; listComplete: boolean }
  | { type: 'scan:saveOrder'; parsed: ParsedOrder; position: number; requestedNo: string }
  | { type: 'scan:finish' }
  | { type: 'scan:discard' }
  | { type: 'scan:checkToken'; token: string }
  | { type: 'report:get'; reportId?: string }
  | { type: 'panel:open' }
  /** Popup or side panel → background */
  | { type: 'scan:start'; mode: ScanMode }
  | { type: 'report:delete'; id: string }
  | { type: 'report:deleteAll' };

/** Background → content script */
export type ToContent = { type: 'scan:begin'; mode: ScanMode };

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

export interface ReportData {
  items: Item[];
}

export const send = <R>(msg: ToBackground): Promise<R> => chrome.runtime.sendMessage(msg);
