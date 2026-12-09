// Daraz addresses and currencies for every supported country live in ./regions.ts.

/** Opening the orders page with this hash starts a scan once the content script loads. */
/** Followed by a one-time code from the background, so links can't start a scan. */
export const SCAN_HASH = '#det-scan-';

/** Bump when the parser improves: stored orders read by an older version are re-read on Rescan. */
export const PARSER_VERSION = 5;

/**
 * TESTING ONLY: stop reading the order list after this many pages.
 * TODO before release: set to Infinity.
 */
// export const MAX_LIST_PAGES = Infinity;
export const MAX_LIST_PAGES = 1;

/** Pause between detail pages, in ms (plan: 2–3 seconds apart). */
export const READ_GAP = { min: 2000, max: 3000 };

/** Orders placed this recently are re-read on Rescan, as their status may still change. */
export const RECENT_DAYS = 30;

/**
 * Public source code, linked from "How it works & privacy" and the store
 * listing. TODO before release: set to the GitHub repository URL.
 */
export const SOURCE_CODE_URL: string = '';
