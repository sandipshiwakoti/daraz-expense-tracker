import { parseAmount } from '../money';
import { classifyStatus, type StatusKey } from '../status';
import type { ParsedItem } from '../types';
/**
 * Collects the order responses relayed by entrypoints/daraz-net.content.ts
 * (page world) and pulls order numbers out of them.
 */

export interface NetPayload {
  url: string;
  data: unknown;
  /** Arrived from the scan's hidden frame rather than the visible page. */
  frame: boolean;
  /** Arrival order, never reused. */
  seq: number;
}

const payloads: NetPayload[] = [];
let seqCounter = 0;
let listening = false;

/** Strips a JSONP wrapper like `mtopjsonp3({...})` and parses. */
export function parseLoose(text: string): unknown {
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch {}
  const m = /^[\w$.]+\(([\s\S]*)\)\s*;?$/.exec(t);
  if (m) {
    try {
      return JSON.parse(m[1]);
    } catch {}
  }
  return null;
}

export function startNetCapture() {
  if (listening) return;
  listening = true;
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.__det !== 'net') return;
    const data = parseLoose(String(e.data.text || ''));
    if (data == null) return;
    payloads.push({ url: String(e.data.url || ''), data, frame: !!e.data.frame, seq: ++seqCounter });
    if (payloads.length > 300) payloads.shift();
  });
  // Ask the page-world script for anything it saw before we started listening.
  window.postMessage({ __det: 'net:dump' }, location.origin);
}

export const capturedPayloads = () => payloads.slice();

const TRADE_KEY = /^trade_?order_?(id|no|number)$/i;
const ORDER_KEY = /^order_?(id|no|number)$/i;

/**
 * Order numbers in a JSON value, in the order they appear. Daraz gives each
 * order a tradeOrderId and each item inside it its own orderId, so when any
 * tradeOrderId is present only those count: the others are items, not orders.
 */
export function orderIdsIn(data: unknown): string[] {
  const trade: string[] = [];
  const plain: string[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 12 || v == null) return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (typeof v !== 'object') return;
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      const isId = (typeof val === 'string' || typeof val === 'number') && /^\d{9,}$/.test(String(val));
      if (isId && TRADE_KEY.test(k)) {
        if (!trade.includes(String(val))) trade.push(String(val));
      } else if (isId && ORDER_KEY.test(k)) {
        if (!plain.includes(String(val))) plain.push(String(val));
      } else walk(val, depth + 1);
    }
  };
  walk(data, 0);
  return trade.length ? trade : plain;
}

/** A point in time to collect responses after (see idsSince). */
export const netMark = () => seqCounter;

/**
 * Order numbers from every response after `mark`, in arrival order. The
 * list response comes first with the page's orders in Daraz's order; follow-up
 * requests for single orders add nothing new.
 */
export function idsSince(mark: number, frameOnly = true): string[] {
  const out: string[] = [];
  for (const p of payloads) {
    if (p.seq <= mark || (frameOnly && !p.frame)) continue;
    for (const id of orderIdsIn(p.data)) if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** Key names only (no values) in captured payloads, for diagnostics. */
export function payloadShapes() {
  return payloads.slice(-10).map((p) => {
    const keys = new Set<string>();
    const walk = (v: unknown, depth: number) => {
      if (depth > 6 || v == null || typeof v !== 'object' || keys.size > 80) return;
      if (Array.isArray(v)) return walk(v[0], depth + 1);
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        keys.add(k);
        walk(val, depth + 1);
      }
    };
    walk(p.data, 0);
    return { url: p.url.split('?')[0], keys: [...keys] };
  });
}


const TITLE_KEY = /^(item_?title|title|item_?name|product_?name|sku_?title|name)$/i;
const IMAGE_KEY = /^(pic|pic_?url|image|image_?url|img|img_?url|item_?pic|item_?image|thumbnail|main_?pic)$/i;
const PRICE_KEY = /^(price|item_?price|unit_?price|paid_?price|sale_?price|amount)$/i;
const QTY_KEY = /^(quantity|qty|buy_?amount|count)$/i;
const SKU_KEY = /^(sku_?info|sku_?text|variation|sku_?desc|props)$/i;

function money(v: unknown): number | null {
  if (typeof v === 'number') return Math.round(v * 100);
  if (typeof v === 'string') {
    const withRs = parseAmount(v);
    if (withRs != null) return withRs;
    const n = Number(v.replace(/,/g, ''));
    return Number.isFinite(n) && v.trim() !== '' ? Math.round(n * 100) : null;
  }
  return null;
}

/**
 * Products for one order from captured background data: objects with a
 * title and a picture, inside a payload that mentions the order number.
 */
export function productsFromPayloads(orderNo: string): ParsedItem[] {
  for (const p of payloads.slice().reverse()) {
    if (!JSON.stringify(p.data).includes(orderNo)) continue;
    const out = productsIn(p.data, orderNo);
    if (out.length) return out;
  }
  return [];
}

const statusKeyOf = (v: unknown) => (typeof v === 'string' ? classifyStatus(v).key : '');

/**
 * Products of order `orderNo` in one payload. A product's own "status" field
 * is often not its status (Daraz sends "cancel" for a completed item: the
 * name of its cancel button). When it isn't a status we recognise, the item
 * takes its package's status (matched by the item's groupId), else the
 * order's, when every status the order states agrees.
 */
export function productsIn(data: unknown, orderNo: string): ParsedItem[] {
  // Only the part of the response that is this order: a list response
  // holds every order on the page, and their products must not mix.
  const scope = orderScope(data, orderNo);
  if (!scope) return [];

  // Statuses stated anywhere in the order, and by component id (packages).
  const byId = new Map<string, StatusKey>();
  const stated = new Set<StatusKey>();
  const collect = (v: unknown, depth: number) => {
    if (depth > 14 || v == null || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach((x) => collect(x, depth + 1));
    const o = v as Record<string, unknown>;
    const fields = o.fields as Record<string, unknown> | undefined;
    const own = statusKeyOf(fields?.status ?? o.status);
    if (own) {
      stated.add(own);
      if (typeof o.id === 'string') byId.set(o.id, own);
    }
    for (const k of Object.keys(o)) collect(o[k], depth + 1);
  };
  collect(scope, 0);
  const orderStatus: StatusKey = stated.size === 1 ? [...stated][0] : '';

  const out: ParsedItem[] = [];
  const seen = new Map<string, ParsedItem>();
  const walk = (v: unknown, depth: number) => {
    if (depth > 14 || v == null || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o);
    const tk = keys.find((k) => TITLE_KEY.test(k) && typeof o[k] === 'string' && (o[k] as string).length > 5);
    const ik = keys.find((k) => IMAGE_KEY.test(k) && typeof o[k] === 'string' && /^(https?:)?\/\//.test(o[k] as string));
    if (tk && ik) {
      const name = String(o[tk]).trim();
      const img = String(o[ik]);
      const key = name + img;
      const pkg = typeof o.groupId === 'string' ? byId.get(o.groupId) : undefined;
      const status = statusKeyOf(o.status) || pkg;
      const earlier = seen.get(key);
      // The same product listed twice (e.g. an order summary, then the item
      // itself): keep the first, but take the status from whichever states one.
      if (earlier) {
        if (status && earlier.status === orderStatus) earlier.status = status;
      } else {
        const pk = keys.find((k) => PRICE_KEY.test(k) && money(o[k]) != null);
        const qk = keys.find((k) => QTY_KEY.test(k) && Number(o[k]) > 0);
        const sk = keys.find((k) => SKU_KEY.test(k) && typeof o[k] === 'string');
        const item: ParsedItem = {
          name,
          variant: sk ? String(o[sk]) : typeof (o.sku as { skuText?: unknown } | undefined)?.skuText === 'string' ? String((o.sku as { skuText: string }).skuText) : '',
          qty: qk ? Number(o[qk]) : 1,
          unitPrice: pk ? money(o[pk])! : 0,
          status: status || orderStatus,
          imageUrl: img.startsWith('//') ? 'https:' + img : img
        };
        seen.set(key, item);
        out.push(item);
      }
      return;
    }
    for (const k of keys) walk(o[k], depth + 1);
  };
  walk(scope, 0);
  return out;
}

/**
 * The object in `data` that is order `orderNo`: the one whose order-number
 * field holds it. A response for a single order (detail page) is returned
 * whole if it names no other order.
 */
export function orderScope(data: unknown, orderNo: string): unknown {
  const all = orderIdsIn(data);
  if (all.length <= 1) return data;
  const found: unknown[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 14 || v == null || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    const o = v as Record<string, unknown>;
    if (Object.entries(o).some(([k, val]) => (TRADE_KEY.test(k) || ORDER_KEY.test(k)) && String(val) === orderNo)) {
      found.push(o);
      return;
    }
    for (const k of Object.keys(o)) walk(o[k], depth + 1);
  };
  walk(data, 0);
  return found.length ? found : null;
}
