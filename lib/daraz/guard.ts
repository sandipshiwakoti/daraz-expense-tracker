/**
 * The only door to the network. Every page the extension opens goes through
 * here, and only two kinds of page are allowed, each read with a plain GET:
 *
 *   https://my.daraz.<country>/customer/order/index          your order list
 *   https://my.daraz.<country>/customer/order/view/?tradeOrderId=<digits>
 *                                                           one order's details
 *
 * Anything else (another path, another site, a POST, extra query values) is
 * refused before a request is made. Each allowed page is written to a log
 * that the scan screen shows, so people can see exactly what was opened.
 *
 * tests/security.test.ts fails the build if network code appears anywhere else.
 */
import { REGIONS } from '../regions';

export class BlockedUrlError extends Error {}

const HOSTS = new Set(REGIONS.map((r) => `my.${r.domain}`));
/** Query keys Daraz adds to list links for its own analytics; harmless to keep. */
const LIST_KEYS = new Set(['spm', 'scm', 'from', 'tab', 'page']);

export type PageKind = 'order list' | 'order details';

/** Which allowed page a URL is, or null. */
export function allowedPage(raw: string): PageKind | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname) || u.username || u.password || u.port) return null;
  // Read from the query string itself: Firefox's content-script sandbox can't
  // spread URLSearchParams iterators ("…is not iterable"). A key that can't be
  // decoded becomes one no rule allows, so the page is refused.
  const keys = u.search
    .slice(1)
    .split('&')
    .filter(Boolean)
    .map((pair) => {
      try {
        return decodeURIComponent(pair.split('=')[0].replace(/\+/g, ' '));
      } catch {
        return '\u0000';
      }
    });
  if (/^\/customer\/order\/index\/?$/.test(u.pathname) && keys.every((k) => LIST_KEYS.has(k))) return 'order list';
  if (
    /^\/customer\/order\/view\/?$/.test(u.pathname) &&
    keys.length === 1 &&
    keys[0] === 'tradeOrderId' &&
    /^\d{6,24}$/.test(u.searchParams.get('tradeOrderId') || '')
  ) {
    return 'order details';
  }
  return null;
}

export function assertAllowed(url: string): PageKind {
  const kind = allowedPage(url);
  if (!kind) throw new BlockedUrlError(`Refused to open ${url}: only Daraz order pages are read.`);
  return kind;
}

export interface PageVisit {
  at: number;
  kind: PageKind;
  /** Path and query only, e.g. /customer/order/view/?tradeOrderId=2000… */
  path: string;
  how: 'read' | 'opened in hidden frame' | 'clicked next page';
}

const visits: PageVisit[] = [];
const listeners = new Set<() => void>();

function record(url: string, kind: PageKind, how: PageVisit['how']) {
  const u = new URL(url);
  visits.push({ at: Date.now(), kind, path: u.pathname + u.search, how });
  if (visits.length > 2000) visits.shift();
  listeners.forEach((fn) => fn());
}

export const pageVisits = () => visits.slice();
export const clearVisits = () => {
  visits.length = 0;
  listeners.forEach((fn) => fn());
};
export const onVisit = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/**
 * Reads an allowed page with GET. Your Daraz sign-in cookie goes along, as it
 * would if you opened the page yourself; nothing is sent in the body, and
 * redirects to anywhere other than an allowed page or Daraz sign-in are refused.
 */
export async function readPage(url: string): Promise<Response> {
  const kind = assertAllowed(url);
  record(url, kind, 'read');
  const res = await fetch(url, { method: 'GET', credentials: 'include', redirect: 'follow', cache: 'no-store' });
  if (res.redirected && !allowedPage(res.url) && !/^https:\/\/member\.daraz\.[a-z.]+\//.test(res.url)) {
    throw new BlockedUrlError(`Daraz redirected ${url} to an unexpected address; not read.`);
  }
  return res;
}

/** Points the hidden frame at an allowed page (or a blank page to clear it). */
export function openInFrame(frame: HTMLIFrameElement, url: string) {
  if (url === 'about:blank') {
    frame.src = url;
    return;
  }
  const kind = assertAllowed(url);
  record(url, kind, 'opened in hidden frame');
  frame.src = url;
}

/**
 * Clicks a list's "next page" control, and nothing else: never a link to
 * another page, never anything that submits a form.
 */
export function clickNextPage(el: HTMLElement) {
  // A button only submits something when it belongs to a form (inside one, or
  // linked by its form="" attribute). Plain buttons outside forms are fine.
  const control = el.closest('button, input') as HTMLButtonElement | HTMLInputElement | null;
  if (el.closest('form') || control?.form) {
    throw new BlockedUrlError('Refused to click: it would submit a form.');
  }
  const link = el.closest('a[href]') as HTMLAnchorElement | null;
  if (link) {
    const href = link.getAttribute('href') || '';
    const isHashOrScript = href === '' || href.startsWith('#') || /^javascript:\s*(void\(0\);?)?\s*$/i.test(href);
    if (!isHashOrScript) {
      // Where it leads, worked out against the page's address; unknown means refused.
      let target: string | null = null;
      try {
        target = new URL(href, el.ownerDocument.location?.href ?? el.baseURI).href;
      } catch {
        target = null;
      }
      if (!target || allowedPage(target) !== 'order list') {
        throw new BlockedUrlError('Refused to click: the link leads away from your order list.');
      }
    }
  }
  const here = el.ownerDocument.location?.href;
  if (here && allowedPage(here)) record(here, allowedPage(here)!, 'clicked next page');
  el.click();
}

/** Product photos: https only, never data:, javascript: or other schemes. */
export function safeImageUrl(url: string): string {
  try {
    const u = new URL(url, 'https://x.invalid');
    return u.protocol === 'https:' && u.hostname !== 'x.invalid' ? u.href : '';
  } catch {
    return '';
  }
}
