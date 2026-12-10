/**
 * Everything that knows how Daraz pages look lives in this file.
 *
 * The parser reads labels and amounts ("Subtotal", "Shipping Fee", "Total",
 * "Placed on …") rather than CSS class names, because Daraz's class names are
 * generated and change between releases. It works on both a fetched page
 * (DOMParser, no layout) and a rendered one (iframe).
 *
 * NOTE: written before real Daraz samples were saved (PLAN.md build step 1).
 * Save real pages to tests/fixtures/private/ and run `npm test` to check it.
 */
import { MONTHS } from '../format';
import { hasAmount, parseAmount, type Paisa } from '../money';
import { LOGIN_URL_RE } from '../regions';
import { classifyStatus, type StatusKey } from '../status';
import type { ParsedItem, ParsedOrder } from '../types';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG']);

/** Each text node as its own trimmed line, in document order. */
export function textLines(root: Node): string[] {
  const out: string[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
      return;
    }
    if (n.nodeType === 1 && SKIP.has((n as Element).tagName.toUpperCase())) return;
    n.childNodes.forEach(walk);
  };
  walk(root);
  return out;
}

// ---------- Blocks: captcha and sign-in ----------

export type Block = 'captcha' | 'login' | null;

export function detectBlock(doc: Document, url: string): Block {
  if (LOGIN_URL_RE.test(url)) return 'login';
  if (/punish|_____tmd_____|captcha/i.test(url)) return 'captcha';
  if (doc.querySelector('#nc_1_n1z, .nc_wrapper, .nc-container, #baxia-dialog-content, .baxia-dialog, iframe[src*="punish"], iframe[src*="captcha"]')) return 'captcha';
  const text = (doc.body?.textContent || '').slice(0, 20000);
  if (/slide to verify|please slide|verify you are human|unusual traffic/i.test(text)) return 'captcha';
  // A sign-in form counts only when it's actually on screen: Daraz pages carry
  // a hidden login popup, which must not read as "signed out".
  const pw = Array.from(doc.querySelectorAll<HTMLInputElement>('input[type="password"]')).find((el) => {
    if (!el.getClientRects().length) return false;
    const st = doc.defaultView?.getComputedStyle(el);
    return !st || (st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0');
  });
  if (pw && /log ?in|sign ?in/i.test(text) && !/my orders/i.test(text)) return 'login';
  return null;
}

// ---------- Order list ----------

/** Order numbers on a list page, in page order (Daraz shows newest first). */
export function parseOrderList(doc: Document): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };
  // Walk links and text together so the order follows the page. "Order" and
  // "#2041…" are often separate text nodes, so a label line arms the next one.
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let armed = false;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) {
      const el = n as Element;
      if (SKIP.has(el.tagName.toUpperCase())) continue;
      for (const attr of ['href', 'data-href', 'data-url', 'data-spm-url']) {
        const v = el.getAttribute?.(attr) || '';
        const m = /(?:tradeOrderId|orderId|order_id)=(\d{6,})|\/order\/(?:view|detail)\/(\d{6,})/i.exec(v);
        if (m) add(m[1] || m[2]);
      }
      continue;
    }
    if (n.parentElement && SKIP.has(n.parentElement.tagName.toUpperCase())) continue;
    const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const re = /(?:Order\s*(?:No\.?|Number|ID)?\s*[#:]?\s*|#\s*)(\d{9,})/gi;
    let found = false;
    for (let m = re.exec(t); m; m = re.exec(t)) {
      add(m[1]);
      found = true;
    }
    if (!found && armed && /^#?\s*\d{9,}$/.test(t)) add(t.replace(/\D/g, ''));
    armed = /^order\s*(no\.?|number|id)?\s*[#:]?$/i.test(t);
  }
  return out;
}

/** Order numbers embedded as data in the page's own <script> tags. */
export function orderIdsInScripts(doc: Document): string[] {
  const trade: string[] = [];
  const plain: string[] = [];
  for (const sc of Array.from(doc.querySelectorAll('script:not([src])'))) {
    const t = sc.textContent || '';
    if (t.length > 3_000_000) continue;
    const re = /["']?(tradeOrderId|tradeOrderNo|orderId|orderNumber)["']?\s*:\s*["']?(\d{9,})/g;
    for (let m = re.exec(t); m; m = re.exec(t)) {
      const list = /^trade/i.test(m[1]) ? trade : plain;
      if (!list.includes(m[2])) list.push(m[2]);
    }
  }
  // Item-level orderIds sit inside orders; prefer real order numbers when present.
  return trade.length ? trade : plain;
}

/** The order number the detail page itself shows ("Order #2000…", "Order No. 2000…"). */
export function pageOrderNo(doc: Document): string | null {
  const lines = textLines(doc.body || doc);
  for (let i = 0; i < lines.length; i++) {
    const m = /order\s*(?:no\.?|number|id)?\s*[#:]?\s*(\d{9,})/i.exec(lines[i]);
    if (m) return m[1];
    if (/^order\s*(no\.?|number|id)?\s*[#:]?$/i.test(lines[i]) && /^#?\s*\d{9,}$/.test(lines[i + 1] || '')) return lines[i + 1].replace(/\D/g, '');
  }
  return null;
}

/**
 * What the scan saw when a page didn't parse, for the console. Only lines
 * mentioning orders, totals or dates, so names and addresses stay out.
 */
export function describePage(doc: Document, url: string) {
  const lines = textLines(doc.body || doc);
  return {
    url,
    title: doc.title,
    textLines: lines.length,
    orderLines: lines.filter((l) => /order|placed|total|subtotal|shipping|#\s*\d/i.test(l) && l.length < 120).slice(0, 40),
    orderLinks: Array.from(doc.querySelectorAll('a[href]'))
      .map((a) => a.getAttribute('href') || '')
      .filter((h) => /order/i.test(h))
      .slice(0, 20),
    iframes: Array.from(doc.querySelectorAll('iframe')).map((f) => (f.getAttribute('src') || '(no src)').split('?')[0]),
    // Background requests the page made (path only), to find where orders come from.
    requests: (doc.defaultView?.performance.getEntriesByType('resource') as PerformanceResourceTiming[] | undefined ?? [])
      .filter((r) => r.initiatorType === 'fetch' || r.initiatorType === 'xmlhttprequest' || (r.initiatorType === 'script' && /mtop|api/i.test(r.name)))
      .map((r) => r.name.split('?')[0])
      .filter((u, i, a) => a.indexOf(u) === i)
      .slice(0, 40),
    scriptOrderIds: orderIdsInScripts(doc).length,
    priceLines: lines.filter((l) => /Rs\.?\s*\d/.test(l)).length,
    statusLines: lines.filter((l) => /^(delivered|cancell?ed|shipped|processing|to receive|completed|returned|refunded)$/i.test(l)).slice(0, 5)
  };
}

export const listIsEmpty =(doc: Document) =>
  /no orders? (yet|found)|you have(n't| not) (placed|made) any orders/i.test(doc.body?.textContent || '');

const isDisabled = (el: Element) =>
  el.hasAttribute('disabled') ||
  el.getAttribute('aria-disabled') === 'true' ||
  /(^|[\s_-])disabled\b/i.test(el.className?.toString() || '') ||
  !!el.closest('[aria-disabled="true"], [disabled]');

const PAGER = '[class*="pagination" i], [class*="pager" i], nav[aria-label*="page" i], [role="navigation"]';
const NEXT_TEXT = /^(next( page)?|›|>|»|→|load more|show more|view more|see more|more orders)$/i;

/**
 * The list's "next page" control, if there is one that isn't disabled:
 * a Next arrow, else the page number after the current one, else a
 * "Load more" button. Daraz's UI library prefixes every class with "next-",
 * so class names alone can't be trusted.
 */
export function findNextPage(doc: Document): HTMLElement | null {
  // 1. Explicit next controls.
  const explicit = doc.querySelectorAll<HTMLElement>(
    '.next-pagination-item.next-next, .next-pagination .next-next, .ant-pagination-next, li.next > a, a[rel="next"], [aria-label="Next page" i], [aria-label="Next" i], [title="Next page" i], [title="Next" i]'
  );
  for (const el of explicit) if (!isDisabled(el)) return el;

  // 2. Inside a pager: the number after the current page.
  for (const pager of Array.from(doc.querySelectorAll<HTMLElement>(PAGER))) {
    const current = pager.querySelector<HTMLElement>('[aria-current="page"], [aria-current="true"], [class*="current" i], [class*="active" i]');
    const n = current ? parseInt((current.textContent || '').trim(), 10) : NaN;
    if (!Number.isNaN(n)) {
      const nextNum = Array.from(pager.querySelectorAll<HTMLElement>('button, a, li, span')).find(
        (el) => (el.textContent || '').trim() === String(n + 1) && !el.querySelector('button, a')
      );
      if (nextNum && !isDisabled(nextNum)) return nextNum;
    }
    // A next arrow inside the pager, by text or label.
    const arrow = Array.from(pager.querySelectorAll<HTMLElement>('button, a, li')).find(
      (el) => NEXT_TEXT.test((el.textContent || '').trim()) || /next/i.test(el.getAttribute('aria-label') || '')
    );
    if (arrow && !isDisabled(arrow)) return arrow;
  }

  // 3. "Load more" style buttons anywhere.
  const more = Array.from(doc.querySelectorAll<HTMLElement>('button, a, [role="button"]')).find(
    (el) => NEXT_TEXT.test((el.textContent || '').trim()) && !isDisabled(el)
  );
  return more || null;
}

/** Pager-looking elements, for diagnostics when paging stops early. */
export function describePager(doc: Document) {
  return Array.from(doc.querySelectorAll<HTMLElement>(PAGER))
    .slice(0, 3)
    .map((el) => ({
      cls: (el.className?.toString() || '').slice(0, 120),
      controls: Array.from(el.querySelectorAll<HTMLElement>('button, a, li'))
        .slice(0, 15)
        .map((c) => `${c.tagName.toLowerCase()}.${(c.className?.toString() || '').split(/\s+/).slice(0, 4).join('.')} "${(c.textContent || '').trim().slice(0, 12)}"${isDisabled(c) ? ' (disabled)' : ''}`)
    }));
}

// ---------- Order detail ----------

const MONTH_RE = MONTHS.map((m) => m.slice(0, 3)).join('|');
const DATE_RE = new RegExp(`(\\d{1,2})\\s+(${MONTH_RE})[a-z]*,?\\s+(\\d{4})`, 'i');
const ISO_RE = /(\d{4})-(\d{2})-(\d{2})/;

function toIso(text: string): string | null {
  const m = DATE_RE.exec(text);
  if (m) {
    const month = MONTHS.findIndex((x) => x.slice(0, 3).toLowerCase() === m[2].slice(0, 3).toLowerCase());
    return `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const iso = ISO_RE.exec(text);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

function placedDate(lines: string[]): string | null {
  for (let i = 0; i < lines.length; i++) {
    if (/placed on|order date|ordered on/i.test(lines[i])) {
      const d = toIso(lines.slice(i, i + 3).join(' '));
      if (d) return d;
    }
  }
  for (const l of lines) {
    const d = toIso(l);
    if (d) return d;
  }
  return null;
}

/** Amounts that follow a label: on the same line or one of the next two. */
function amountsFor(lines: string[], label: RegExp, exclude?: RegExp): Paisa[] {
  const out: Paisa[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!label.test(l) || (exclude && exclude.test(l)) || l.length > 60) continue;
    for (let k = 0; k <= 2 && i + k < lines.length; k++) {
      const a = parseAmount(lines[i + k]);
      if (a != null) {
        out.push(a);
        break;
      }
      if (k > 0 && !hasAmount(lines[i + k]) && /[a-z]{3}/i.test(lines[i + k]) && !/^[-−]$/.test(lines[i + k])) break;
    }
  }
  return out;
}

/**
 * Text of an element that a person reads as status: buttons and links left
 * out, and anything inside `skip` (other products' rows).
 */
function statusText(el: Element, skip: Element[] = []): string {
  const parts: string[] = [];
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.parentElement?.closest('button, a, [role="button"], select, option, script, style')) continue;
    if (skip.some((r) => r.contains(n))) continue;
    const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
    if (t) parts.push(t);
  }
  // Separate text nodes so a phrase is never stitched across two of them.
  return parts.join(' | ');
}

/**
 * An item's status, from everything its row says (see lib/status.ts for the
 * rules). Delivered items often carry "Return" or "Refund" action buttons,
 * which are ignored.
 */
export function statusOf(el: Element): StatusKey {
  return classifyStatus(statusText(el)).key;
}

/** An amount next to "refund" in some text ("Partial refund of Rs. 200"), or 0. */
function refundAmountIn(text: string): Paisa {
  const m = /refund(?:ed)?[^|]{0,40}?((?:-|−)?\s*(?:Rs\.?|NPR|PKR|LKR|BDT|Tk\.?|৳|रु\.?)\s*\d[\d,]*(?:\.\d{1,2})?)/i.exec(text);
  return m ? Math.abs(parseAmount(m[1]) ?? 0) : 0;
}

/** A usable image URL from lazy-loaded or plain <img>. */
function srcOf(img: Element): string {
  const raw =
    img.getAttribute('data-src') ||
    img.getAttribute('data-ks-lazyload') ||
    img.getAttribute('data-original') ||
    (img.getAttribute('srcset') || '').split(/\s+/)[0] ||
    img.getAttribute('src') ||
    '';
  if (!raw || raw.startsWith('data:')) return '';
  return raw.startsWith('//') ? 'https:' + raw : raw;
}

function imageOf(el: Element): string {
  for (const img of Array.from(el.querySelectorAll('img'))) {
    const src = srcOf(img);
    if (src && !NOT_PRODUCT_IMG.test(src + ' ' + (img.getAttribute('alt') || '') + ' ' + img.className)) return src;
  }
  // Some rows draw the photo as a CSS background.
  for (const node of [el, ...Array.from(el.querySelectorAll('[style*="background"]'))]) {
    const m = /url\(["']?([^"')]+)["']?\)/.exec(node.getAttribute('style') || '');
    if (m && !NOT_PRODUCT_IMG.test(m[1])) return m[1].startsWith('//') ? 'https:' + m[1] : m[1];
  }
  return '';
}

const NOT_PRODUCT_IMG = /logo|icon|avatar|sprite|flag|badge|banner|placeholder|tps\/|\.svg|\.gif/i;

const isStruck = (el: Element) =>
  !!el.closest('del, s, strike, [class*="origin" i], [class*="strike" i], [class*="line-through" i]');

/** The first amount in `el` that isn't a crossed-out original price. */
function priceIn(el: Element): Paisa | null {
  const walker = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const a = parseAmount(n.textContent || '');
    if (a != null && a > 0 && !isStruck(n.parentElement!)) return a;
  }
  return null;
}

function productKey(a: HTMLAnchorElement): string {
  const href = a.getAttribute('href') || '';
  const m = /-i(\d+)(?:-s(\d+))?/.exec(href);
  return m ? m[0] : href.split('?')[0];
}

/**
 * Product rows: each product link, widened to the largest ancestor that still
 * holds only that product, so its price, quantity and status come with it.
 */
function parseLinkedItems(doc: Document): ParsedItem[] {
  const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href*="/products/"], a[href*=".html"][href*="-i"]'));
  const byKey = new Map<string, HTMLAnchorElement[]>();
  for (const a of links) {
    const k = productKey(a);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k)!.push(a);
  }
  const distinctIn = (el: Element) => new Set(Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href*="/products/"], a[href*=".html"][href*="-i"]')).map(productKey)).size;

  const items: ParsedItem[] = [];
  const usedRows = new Set<Element>();
  for (const [, group] of byKey) {
    const a = group.find((x) => (x.textContent || '').trim().length > 2) || group[0];
    let row: Element | null = null;
    for (let el = a.parentElement; el && el !== doc.body; el = el.parentElement) {
      if (distinctIn(el) > 1) break;
      if (row && textLines(el).join(' ').length > 800) break;
      if (priceIn(el) != null) row = el;
      else if (row) row = el;
    }
    if (!row || usedRows.has(row)) continue;
    usedRows.add(row);

    const lines = textLines(row);
    const name = (a.textContent || '').replace(/\s+/g, ' ').trim() || row.querySelector('img')?.getAttribute('alt') || 'Daraz product';
    const qtyMatch = /(?:qty|quantity)\s*:?\s*(\d+)/i.exec(lines.join(' ')) || /(?:^|\s)[x×]\s*(\d{1,3})\b/i.exec(lines.join(' '));
    const variant = lines.find((l) => l !== name && /:/.test(l) && !/qty|quantity/i.test(l) && !hasAmount(l) && l.length < 80) || '';
    items.push({
      name,
      variant,
      qty: qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1,
      unitPrice: priceIn(row) ?? 0,
      status: statusOf(row),
      refund: refundOf(row),
      imageUrl: imageOf(row),
      _row: row
    } as ParsedItem);
  }
  return items;
}

const NOT_TITLE = /^(qty|quantity|x\s*\d|\d+$)|^(until|by|before|on|from|till)\b|return|review|buy again|chat|seller|store|shop|warranty|guarantee|track|cancel|refund|delivered|completed|shipped|processing|package|sold by|estimated|arriv|receive|write|contact|view|details?$|\bdays?\b|free (delivery|shipping)/i;

const isTitleLike = (l: string) =>
  l.length >= 6 && !hasAmount(l) && !NOT_TITLE.test(l) && !DATE_RE.test(l) && !/^[\d\s:,./-]+$/.test(l) && !(/:/.test(l) && l.length < 40);

/**
 * Best product title in a row: the photo's alt text, else an element named
 * like a title, else the longest line that isn't a price, date or label.
 */
function titleIn(row: Element, lines: string[], alt: string): string {
  if (alt.trim().length > 8 && !NOT_PRODUCT_IMG.test(alt) && isTitleLike(alt.trim())) return alt.trim();
  for (const el of Array.from(row.querySelectorAll('[class*="title" i], [class*="name" i], [title]'))) {
    const t = ((el.getAttribute('title') || '').trim().length > 8 ? el.getAttribute('title')! : el.textContent || '').replace(/\s+/g, ' ').trim();
    if (isTitleLike(t) && t.length < 300) return t;
  }
  return lines.filter(isTitleLike).sort((a, b) => b.length - a.length)[0] || '';
}

/**
 * Product rows found from product photos: the smallest block around each
 * photo that also holds a price, as long as it holds no other product photo
 * and none of the order summary.
 */
function parseImageItems(doc: Document): ParsedItem[] {
  const imgs = Array.from(doc.querySelectorAll('img')).filter((img) => {
    const src = srcOf(img);
    if (!src || NOT_PRODUCT_IMG.test(src + ' ' + (img.getAttribute('alt') || '') + ' ' + img.className)) return false;
    const w = Number(img.getAttribute('width') || 0);
    const h = Number(img.getAttribute('height') || 0);
    return !(w && w < 40) && !(h && h < 40);
  });
  const isProductImg = new Set(imgs);
  const items: ParsedItem[] = [];
  const used = new Set<Element>();
  for (const img of imgs) {
    let row: Element | null = null;
    for (let el = img.parentElement; el && el !== doc.body; el = el.parentElement) {
      const others = Array.from(el.querySelectorAll('img')).filter((x) => x !== img && isProductImg.has(x) && srcOf(x) !== srcOf(img));
      if (others.length) break;
      const text = textLines(el).join(' ');
      if (text.length > 700 || /sub\s*-?\s*total|shipping fee|grand total/i.test(text)) break;
      if (priceIn(el) != null) {
        row = el;
        break;
      }
    }
    if (!row || used.has(row)) continue;
    used.add(row);
    const lines = textLines(row);
    const name = titleIn(row, lines, img.getAttribute('alt') || '');
    if (!name) continue;
    const joined = lines.join(' ');
    const qtyMatch = /(?:qty|quantity)\s*:?\s*(\d+)/i.exec(joined) || /(?:^|\s)[x×]\s*(\d{1,3})\b/i.exec(joined);
    const variant = lines.find((l) => l !== name && /:/.test(l) && !/qty|quantity/i.test(l) && !hasAmount(l) && l.length < 80) || '';
    items.push({
      name,
      variant,
      qty: qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1,
      unitPrice: priceIn(row) ?? 0,
      status: statusOf(row),
      refund: refundOf(row),
      imageUrl: srcOf(img),
      _row: row
    } as ParsedItem);
  }
  return items;
}

/** Product links first; Daraz's order page often has none, so fall back to photos. */
const RECOMMEND_RE = /just for you|you may also like|recommended|buy again|similar|frequently bought|people also|more from|top picks/i;

/** Inside a "Just for you" or similar block rather than the order itself. */
function inRecommendations(el: Element): boolean {
  for (let a = el.parentElement; a && a.tagName !== 'BODY'; a = a.parentElement) {
    if (RECOMMEND_RE.test(textLines(a).slice(0, 3).join(' '))) return true;
  }
  return false;
}

/**
 * Product links first; Daraz's order page often has none, so fall back to
 * photos. Keeps only rows in the order itself: not in recommendation blocks,
 * and no more than the "Subtotal (N items)" count.
 */
function parseItems(doc: Document): ParsedItem[] {
  const linked = parseLinkedItems(doc);
  let items = linked.length ? linked : parseImageItems(doc);
  const own = items.filter((it) => !(it as ParsedItem & { _row?: Element })._row || !inRecommendations((it as ParsedItem & { _row?: Element })._row!));
  if (own.length) items = own;
  const m = /sub\s*-?\s*total\s*\(\s*(\d+)\s*items?\s*\)/i.exec(textLines(doc.body).join(' '));
  if (m) {
    const cap = Number(m[1]);
    const out: ParsedItem[] = [];
    let units = 0;
    for (const it of items) {
      if (units >= cap) break;
      out.push(it);
      units += it.qty;
    }
    items = out;
  }
  return items;
}

type RowItem = ParsedItem & { _row?: Element };

/**
 * Refund or cancellation messages outside the item rows (a banner under a
 * product, a refund card) apply to the nearest product above them, or to the
 * only product in a one-item order.
 */
/** What a partially refunded row got back, if it says. */
function refundOf(row: Element): Paisa | undefined {
  const t = statusText(row);
  if (classifyStatus(t).key !== 'partially refunded') return undefined;
  return refundAmountIn(t) || undefined;
}

const MESSAGE_KEYS = new Set<StatusKey>(['refunded', 'returned', 'refund pending', 'cancelled', 'cancellation pending', 'delivery failed', 'partially refunded']);

function applyLeftOutMessages(doc: Document, items: RowItem[]) {
  const rows = items.filter((it) => it._row);
  if (!rows.length) return;
  // Look only near the products: the smallest block holding all of them,
  // widened a few levels so a message just below a product is included.
  let area: Element = rows[0]._row!;
  while (area.parentElement && !rows.every((it) => area.contains(it._row!))) area = area.parentElement;
  for (let i = 0; i < 4 && area.parentElement && area.parentElement !== doc.body; i++) area = area.parentElement;
  const walker = doc.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (!parent || parent.closest('button, a, [role="button"], script, style')) continue;
    const text = n.textContent || '';
    const msg = classifyStatus(text);
    // Only messages that take money back or stop an order: a refund, return,
    // cancellation or failed delivery, finished or in progress.
    if (!MESSAGE_KEYS.has(msg.key) || rows.some((it) => it._row!.contains(n))) continue;
    if (inRecommendations(parent)) continue;
    const above = rows.filter((it) => it._row!.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
    const target = above.length ? above[above.length - 1] : rows.length === 1 ? rows[0] : null;
    if (!target || !classifyStatus(target.status).counted) continue;
    target.status = msg.key;
    if (msg.key === 'partially refunded') target.refund = refundAmountIn(text) || target.refund;
  }
}

/**
 * Items whose own row states no status. Daraz groups products into packages
 * and often prints one status per package ("Package 1 · Delivered"), which
 * lands inside one product's row but not the others'. Such an item takes the
 * nearest status around it, ignoring other products' rows so a cancelled
 * neighbour can't leak in. Failing that, if every item that does have a
 * status agrees, it takes that one.
 */
function fillMissingStatuses(doc: Document, items: RowItem[]) {
  const rows = items.filter((it) => it._row);
  for (const it of rows) {
    if (it.status) continue;
    const others = rows.filter((o) => o !== it).map((o) => o._row!);
    for (let el = it._row!.parentElement; el && el !== doc.body; el = el.parentElement) {
      if (inRecommendations(el)) break;
      const key = classifyStatus(statusText(el, others)).key;
      if (key) {
        it.status = key;
        break;
      }
    }
  }
  const known = new Set(items.map((it) => it.status).filter(Boolean));
  if (known.size === 1) {
    const [only] = known;
    items.forEach((it) => (it.status ||= only));
  }
}

/** True when the items are only the "Order 123" stand-in. */
export const isPlaceholder = (items: ParsedItem[], orderNo: string) =>
  items.length === 1 && items[0].name === `Order ${orderNo}`;

/**
 * Makes item prices add up to the page's subtotal, so item totals match
 * the order total. Handles prices shown per line instead of per unit, and
 * otherwise scales them.
 */
export function reconcilePrices(items: ParsedItem[], subtotal: number) {
  if (items.length < 2 || !subtotal) return;
  // Items whose price wasn't found share what the others leave of the subtotal.
  const missing = items.filter((it) => !it.unitPrice);
  if (missing.length && missing.length < items.length) {
    const knownSum = items.reduce((a, it) => a + it.unitPrice * it.qty, 0);
    const left = subtotal - knownSum;
    if (left > 0) {
      let rest = left;
      missing.forEach((it, i) => {
        const line = i === missing.length - 1 ? rest : Math.round(left / missing.length);
        rest -= line;
        it.unitPrice = Math.round(line / it.qty);
      });
      return;
    }
  }
  const lineSum = items.reduce((a, it) => a + it.unitPrice * it.qty, 0);
  if (lineSum === subtotal) return;
  const shownSum = items.reduce((a, it) => a + it.unitPrice, 0);
  if (shownSum === subtotal) {
    items.forEach((it) => (it.unitPrice = Math.round(it.unitPrice / it.qty)));
    return;
  }
  if (!lineSum) {
    items.forEach((it) => (it.unitPrice = Math.round(subtotal / items.length / it.qty)));
    return;
  }
  let left = subtotal;
  items.forEach((it, i) => {
    const line = i === items.length - 1 ? left : Math.round((it.unitPrice * it.qty * subtotal) / lineSum);
    left -= line;
    it.unitPrice = Math.round(line / it.qty);
  });
}

/** Null when the page doesn't (yet) hold an order's numbers. */
export function parseOrderDetail(doc: Document, orderNo: string): ParsedOrder | null {
  if (!doc.body) return null;
  const lines = textLines(doc.body);

  const subtotals = amountsFor(lines, /^sub\s*-?\s*total/i);
  const totals = amountsFor(lines, /^(order\s+)?total(\s+(payment|paid|amount))?\b|^grand total|^amount paid/i, /sub\s*total|items?\)?$/i);
  const shipping = amountsFor(lines, /^(shipping|delivery)(\s+fee)?s?\b/i, /promotion|discount|voucher|saving|free/i);
  const discounts = amountsFor(lines, /voucher|discount|promotion|coupon|coins|saving/i);

  const items: ParsedItem[] = parseItems(doc);
  applyLeftOutMessages(doc, items as RowItem[]);
  fillMissingStatuses(doc, items as RowItem[]);
  items.forEach((it) => delete (it as RowItem)._row);
  const total = totals.length ? totals[totals.length - 1] : null;
  if (total == null && !items.length) return null;

  const placedAt = placedDate(lines);
  if (!placedAt) return null;

  const status = statusOf(doc.body);
  let subtotal = subtotals.length ? subtotals[0] : null;

  // One item and no visible line price: the subtotal is its price.
  if (items.length === 1 && subtotal != null && items[0].unitPrice * items[0].qty !== subtotal) {
    items[0].unitPrice = Math.round(subtotal / items[0].qty);
  }
  if (!items.length && subtotal != null) {
    items.push({ name: `Order ${orderNo}`, variant: '', qty: 1, unitPrice: subtotal, status, imageUrl: '' });
  }
  if (subtotal == null) subtotal = items.reduce((a, it) => a + it.unitPrice * it.qty, 0);
  reconcilePrices(items, subtotal);

  return {
    orderNo: pageOrderNo(doc) || orderNo,
    placedAt,
    status,
    subtotal,
    deliveryFee: shipping.reduce((a, x) => a + Math.abs(x), 0),
    voucher: discounts.reduce((a, x) => a + Math.abs(x), 0),
    paidTotal: total,
    items
  };
}
