import type { Item, ParsedOrder, ScanState } from './types';

/** Content script → background */
export type ToBackground =
  | { type: 'scan:resumeInfo' }
  | { type: 'scan:known'; orderNos: string[] }
  | { type: 'scan:setQueue'; orderQueue: string[]; listOrder: string[] }
  | { type: 'scan:saveOrder'; parsed: ParsedOrder; position: number; requestedNo: string }
  | { type: 'data:clear' }
  | { type: 'scan:finish' }
  | { type: 'report:get' }
  | { type: 'scan:staged' }
  | { type: 'scan:discard' }
  | { type: 'scan:checkToken'; token: string }
  | { type: 'panel:open' }
  /** Popup or side panel → background */
  | { type: 'scan:start' };

/** Background → content script */
export type ToContent = { type: 'scan:begin' };

export interface ResumeInfo {
  state: ScanState | null;
}

export interface KnownOrders {
  known: Record<string, { placedAt: string; status: string; parser?: number }>;
}

export interface SavedOrder {
  items: Item[];
}

export interface ReportData {
  items: Item[];
}

export const send = <R>(msg: ToBackground): Promise<R> => chrome.runtime.sendMessage(msg);
