// Daraz addresses and currencies for every supported country live in ./regions.ts.

/** Opening the orders page with this hash starts a scan once the content script loads. */
/** Followed by a one-time code from the background, so links can't start a scan. */
export const SCAN_HASH = "#det-scan-";

/** Bump when the parser improves: stored orders read by an older version are re-read on Rescan. */
export const PARSER_VERSION = 7;

/**
 * Stop reading the order list after this many pages. Infinity for release;
 * set a small number while testing (tests/release.test.ts fails until it's
 * Infinity again, so a test value can't ship).
 */
export const MAX_LIST_PAGES = Infinity;

/**
 * Testing only: read just the orders on this page of the order list (earlier
 * pages are paged through but not read). null for release;
 * tests/release.test.ts fails until it's null again.
 */
export const ONLY_LIST_PAGE: number | null = null;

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

/** Every wait and time limit, in milliseconds. */
export const TIMING = {
    /** A page in the hidden frame must finish loading within this. */
    pageLoadTimeout: 30_000,
    /** …and show its data within this once loaded. */
    pageReadyTimeout: 20_000,
    /** An order page fetched without products gets this long to render them. */
    renderedDetailTimeout: 12_000,
    /** Clicking Next must bring new orders within this. */
    nextPageTimeout: 20_000,
    /** Lists that load more on scroll get this long. */
    scrollLoadTimeout: 8_000,
    /** A list page is read once no new orders arrive for this long. */
    listQuietMs: 1_500,
    /** An empty list is believed after this long without orders. */
    emptyListQuietMs: 3_000,
    /** Ask Daraz whether you're signed out after the frame is unreadable this long. */
    signInCheckAfter: 3_000,
    /** How often a waiting page is checked again. */
    pollMs: 500,
    /** How often Daraz's "check it's you" is checked for completion, and for how long. */
    checkPollMs: 1_000,
    checkTimeout: 15 * 60_000,
    /** Pause after moving to the next list page. */
    betweenListPages: 800,
    /** Wait before retrying a page that didn't load. */
    retryAfter: 3_000,
    /** How long an order stays on the card "being scanned" before it prints. */
    scanShowMs: 1_200,
    /** A start code in the page address is valid this long. */
    scanTokenTtl: 60_000,
    /** A scan that hasn't finished within this is treated as abandoned. */
    /** A running scan tells the extension it's alive this often. */
    heartbeatMs: 10_000,
    /** No heartbeat for this long: the scan's tab closed, crashed or lost the extension (reload, update). It can be continued. */
    liveStaleMs: 30_000,
    /** "Report saved" toast. */
    toastMs: 6_000,
    /** Tips while you wait change this often. */
    tipRotateMs: 8_000,
} as const;
