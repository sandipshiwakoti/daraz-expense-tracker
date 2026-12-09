/**
 * Every Daraz country the extension supports. Each runs the same Daraz
 * platform, so pages look the same; addresses and currency differ.
 */
export interface Region {
  id: 'np' | 'pk' | 'bd' | 'lk';
  name: string;
  /** e.g. 'daraz.com.np' */
  domain: string;
  currency: {
    /** Shown before amounts: 'Rs', '৳' */
    symbol: string;
    /** ISO code, for exports: 'NPR' */
    code: string;
    /** Number grouping: 'en-IN' gives 1,23,456; 'en-US' gives 123,456 */
    locale: string;
  };
}

export const REGIONS: Region[] = [
  { id: 'np', name: 'Nepal', domain: 'daraz.com.np', currency: { symbol: 'Rs', code: 'NPR', locale: 'en-IN' } },
  { id: 'pk', name: 'Pakistan', domain: 'daraz.pk', currency: { symbol: 'Rs', code: 'PKR', locale: 'en-US' } },
  { id: 'bd', name: 'Bangladesh', domain: 'daraz.com.bd', currency: { symbol: '৳', code: 'BDT', locale: 'en-IN' } },
  { id: 'lk', name: 'Sri Lanka', domain: 'daraz.lk', currency: { symbol: 'Rs', code: 'LKR', locale: 'en-US' } }
];

export const DEFAULT_REGION = REGIONS[0];

/** Which Daraz country a URL belongs to, or null if it isn't Daraz. */
export function regionOfUrl(url: string | undefined | null): Region | null {
  if (!url) return null;
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return null;
  }
  return REGIONS.find((r) => host === r.domain || host.endsWith('.' + r.domain)) ?? null;
}

export const regionById = (id: string | undefined | null) => REGIONS.find((r) => r.id === id) ?? null;

/** Addresses for one country's Daraz. */
export function darazUrls(r: Region) {
  return {
    ordersUrl: `https://my.${r.domain}/customer/order/index`,
    detailUrl: (orderNo: string) => `https://my.${r.domain}/customer/order/view/?tradeOrderId=${encodeURIComponent(orderNo)}`,
    loginUrl: `https://member.${r.domain}/user/login`
  };
}

/** Match patterns for the order pages (content scripts, fonts). */
export const ORDER_PAGE_MATCHES = REGIONS.map((r) => `https://my.${r.domain}/*`);

/** Every Daraz site, so the popup can recognise any Daraz tab. */
export const ALL_SITE_MATCHES = REGIONS.flatMap((r) => [`https://my.${r.domain}/*`, `https://www.${r.domain}/*`]);

const domains = REGIONS.map((r) => r.domain.replace(/\./g, '\\.')).join('|');
const ORDERS_LIST_RE = new RegExp(`^https://my\\.(?:${domains})/customer/order/index/?(\\?|#|$)`, 'i');

/** Any country's My Orders page, with or without a trailing slash or tracking (?spm=…) query. */
export const isOrdersList = (url: string) => ORDERS_LIST_RE.test(url);

/** Daraz's sign-in site in any country. */
export const LOGIN_URL_RE = /member\.daraz\.|\/user\/login|\/login\b/i;
