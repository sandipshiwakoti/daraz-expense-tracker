// Daraz Nepal. Every URL the extension touches lives here.
export const DARAZ = {
    ordersHost: "my.daraz.com.np",
    ordersUrl: "https://my.daraz.com.np/customer/order/index",
    /** Any orders list page, with or without a trailing slash or tracking (?spm=…) query. */
    isOrdersList: (url: string) =>
        /^https:\/\/my\.daraz\.com\.np\/customer\/order\/index\/?(\?|#|$)/i.test(
            url,
        ),
    detailUrl: (orderNo: string) =>
        `https://my.daraz.com.np/customer/order/view/?tradeOrderId=${encodeURIComponent(orderNo)}`,
    loginUrl: "https://member.daraz.com.np/user/login",
    tabPatterns: ["https://my.daraz.com.np/*", "https://www.daraz.com.np/*"],
};

/** Opening the orders page with this hash starts a scan once the content script loads. */
export const SCAN_HASH = "#det-scan";

/** Bump when the parser improves: stored orders read by an older version are re-read on Rescan. */
export const PARSER_VERSION = 5;

/**
 * TESTING ONLY: stop reading the order list after this many pages.
 * TODO before release: set to Infinity.
 */
export const MAX_LIST_PAGES = Infinity;
// export const MAX_LIST_PAGES = 2;

/** Pause between detail pages, in ms (plan: 2–3 seconds apart). */
export const READ_GAP = { min: 2000, max: 3000 };

/** Orders placed this recently are re-read on Rescan, as their status may still change. */
export const RECENT_DAYS = 30;
