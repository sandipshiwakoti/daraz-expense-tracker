import type { Paisa } from './money';

export interface Order {
  orderNo: string;
  /** 'YYYY-MM-DD' */
  placedAt: string;
  status: string;
  /** Sum of item prices at checkout, kept items and left-out items alike. */
  subtotal: Paisa;
  deliveryFee: Paisa;
  /** Vouchers, promotions and coins together, as a positive number. */
  voucher: Paisa;
  /** What Daraz says was paid for the order. */
  paidTotal: Paisa;
  itemCount: number;
  scannedAt: number;
  /** False when the page's own total didn't match our sum and we adjusted the voucher. */
  totalsMatched: boolean;
  /** PARSER_VERSION that read this order. */
  parser?: number;
  /** Position in Daraz's own order list (0 = top) at the last scan. */
  listPos?: number;
  /** Daraz country (regions.ts id), for its currency. */
  region?: string;
}

export interface Item {
  /** `${orderNo}-${index}` */
  id: string;
  orderNo: string;
  placedAt: string;
  name: string;
  variant: string;
  qty: number;
  unitPrice: Paisa;
  deliveryShare: Paisa;
  voucherShare: Paisa;
  /** unitPrice × qty + deliveryShare − voucherShare; 0 for left-out items. */
  paid: Paisa;
  status: string;
  imageUrl: string;
  /** Money returned on a partial refund; already taken off `paid`. */
  refund?: Paisa;
  /** Copied from its order, for sorting like Daraz's list. */
  listPos?: number;
  /** Daraz country (regions.ts id), for its currency. */
  region?: string;
}

/**
 * How a scan works. 'update' re-reads only new orders and ones that could
 * still change, and carries the rest over from the current report. 'full'
 * reads everything and starts a new report; the old one moves to history.
 */
export type ScanMode = 'update' | 'full';
/** How a scan starts: a new one, or carrying on a paused one. */
export type ScanStart = ScanMode | 'resume';

/**
 * The scan running right now, kept in chrome.storage.session: Chrome clears
 * that on extension reload, update and browser restart, so a scan that died
 * with them can never look like it's still running.
 */
export interface LiveScan {
  tabId: number;
  windowId: number;
  /** Last heartbeat. */
  at: number;
}

/** A product as the order list shows it: shown on the scan card while its order's page loads. */
export interface OrderPreview {
  name: string;
  imageUrl: string;
}

/** One order the scan has read, for rebuilding its progress bars on Continue. */
export interface ReadTick {
  orderNo: string;
  paid: number;
  month: number;
}

export interface ScanState {
  id: 'current';
  orderQueue: string[];
  /** Every order number in Daraz's list order, from the last list read. */
  listOrder?: string[];
  position: number;
  startedAt: number;
  finishedAt: number | null;
  mode?: ScanMode;
  /** Update scans: the report being updated. */
  baseReportId?: string | null;
  region?: string;
  /** This scan's list read reached the end (or an Update stopped early on a complete report). */
  listComplete?: boolean;
  /** Set when Pause was pressed; cleared when the scan continues. */
  pausedAt?: number | null;
  /** Last time the scan saved an order: a scan that's gone quiet was left mid-way. */
  lastActiveAt?: number;
  /** Orders read so far, in queue order. */
  read?: ReadTick[];
  /** Each queued order's product names and photos from the order list, so Continue shows them while pages load. */
  previews?: Record<string, OrderPreview[]>;
}

/** One saved report: a full scan, kept up to date by later Update scans. */
export interface Report {
  id: string;
  /** When its full scan finished. */
  createdAt: number;
  /** When it was last updated (same as createdAt until an Update scan). */
  updatedAt: number;
  region: string;
  /** Totals, so history can be listed without loading every order. */
  orderCount: number;
  itemCount: number;
  totalPaid: Paisa;
  /** How many times an Update scan refreshed it. */
  updates: number;
  /**
   * The scans behind it went through the whole order list. Only then can an
   * Update stop at the first page of orders it already has.
   */
  listComplete?: boolean;
}

/** Orders and items stored under the report they belong to. */
export type StoredOrder = Order & { reportId: string };
export type StoredItem = Item & { reportId: string };

/** What the parser pulls out of one order detail page. */
export interface ParsedItem {
  name: string;
  /** Money returned on a partial refund (the item is kept). */
  refund?: Paisa;
  variant: string;
  qty: number;
  unitPrice: Paisa;
  status: string;
  imageUrl: string;
}

export interface ParsedOrder {
  orderNo: string;
  /** Daraz country the order was read from. */
  region?: string;
  placedAt: string;
  status: string;
  subtotal: Paisa | null;
  deliveryFee: Paisa;
  voucher: Paisa;
  paidTotal: Paisa | null;
  items: ParsedItem[];
}
