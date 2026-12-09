// Daraz addresses and currencies for every supported country live in ./regions.ts.

/** Opening the orders page with this hash starts a scan once the content script loads. */
/** Followed by a one-time code from the background, so links can't start a scan. */
export const SCAN_HASH = "#det-scan-";

/** Bump when the parser improves: stored orders read by an older version are re-read on Rescan. */
export const PARSER_VERSION = 5;

/**
 * TESTING ONLY: stop reading the order list after this many pages.
 * TODO before release: set to Infinity.
 */
// export const MAX_LIST_PAGES = Infinity;
export const MAX_LIST_PAGES = 2;

/** Pause between detail pages, in ms (plan: 2–3 seconds apart). */
export const READ_GAP = { min: 2000, max: 3000 };

/**
 * Update re-reads delivered orders placed within this many days, in case
 * they're returned later. 0: a completed order already in the report is
 * done; only unfinished ones are re-read (Full rescan catches late refunds).
 */
export const RECENT_DAYS = 0;

/**
 * Public source code, linked from "How it works & privacy" and the store
 * listing.
 */
export const SOURCE_CODE_URL: string =
    "https://github.com/sandipshiwakoti/daraz-expense-tracker";
