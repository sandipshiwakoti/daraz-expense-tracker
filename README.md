# Daraz Expense Tracker

A browser extension for Firefox, Microsoft Edge and Chrome that calculates your total spending on Daraz from your own order history, including delivery fees and voucher discounts.

Supports **Daraz Nepal, Pakistan, Bangladesh and Sri Lanka**. Free and open source. All data is processed and stored locally in your browser.

> This project is independent and is not affiliated with, endorsed by or connected to Daraz.

---

## Features

- **Accurate totals.** Item prices plus delivery fees, minus vouchers: the amount you actually paid.
- **Spending breakdown.** Item cost, delivery fees and voucher savings, shown separately.
- **Flexible periods.** This month, the last 3 months, this year, all time, or a custom date range. A 12-month chart shows each month's total; select a month to filter the report to it.
- **Product list.** Every purchased item with its photo, in the same order as your Daraz order history. Search by name or sort by price.
- **Only completed purchases count.** Cancelled, refunded, returned and undelivered items are excluded from the total and listed separately under **Not counted**, each with the reason.
- **Incremental updates.** After the first scan, **Check new orders** reads only new orders and orders whose status may still change.
- **Pause and continue.** A scan can be paused and resumed later without losing progress.
- **Report history.** Previous reports are kept for reference until you delete them.
- **Export.** Download the current view as Excel, CSV or PDF.

---

## Installation

### From a store

| Browser | Store |
|---|---|
| Firefox 128 or later | Firefox Add-ons _(coming soon)_ |
| Microsoft Edge | Microsoft Edge Add-ons _(coming soon)_ |
| Chrome | Chrome Web Store _(coming soon)_ |

Installing from a store is recommended: updates are installed automatically, and each version is reviewed by the store before it is published.

### Manual installation (Chrome or Edge)

1. Download `daraz-expense-tracker-<version>-chrome.zip` from the [Releases page](https://github.com/sandipshiwakoti/daraz-expense-tracker/releases) and extract it.
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder.
5. Optionally, pin the extension from the Extensions menu in the toolbar.

The browser shows a Developer mode notice for extensions installed this way. This is expected and does not affect other browser settings. Manually installed copies don't update automatically.

In Firefox, install from Firefox Add-ons: Firefox only keeps unsigned add-ons until it restarts.

---

## Usage

### Creating a report

1. Sign in to Daraz.
2. Open **My Orders** (account menu → My Orders).
3. Click the extension icon and select **Scan my orders**.
4. The scan first collects your order list, then reads each order's details. An estimated time is shown; large histories can take several minutes. You can use other tabs while it runs.
5. When the scan completes, select **Open full report**.

Scanning is available only on the My Orders page. On any other page, the scan button is disabled and explains where to go.

### Pausing and resuming a scan

Select **Pause** to stop a scan in progress. All orders read so far are saved. To resume, select **Continue** on the page, or later open My Orders and select **Continue scan** in the extension. Scanning resumes from the next unread order.

A scan that was interrupted (for example, by closing the tab) can be resumed the same way. **Discard** removes the paused scan's progress; existing reports are not affected.

### Updating a report

Open My Orders and select **Check new orders**. Only new orders and orders whose status may still change (such as those in transit) are read.

To rebuild a report from scratch, use **Start a full rescan** in **All my reports**. The previous report is kept in history.

### Reading the report

Select **Open full report** in the extension. The report opens next to the Daraz page, in the side panel (Chrome, Edge) or the sidebar (Firefox).

| Section | Description |
|---|---|
| **You paid** | Total paid for completed orders in the selected period |
| **At checkout** | Cost of the items |
| **Delivery** | Delivery fees paid |
| **Vouchers** | Savings from vouchers, coupons and coins |
| **Last 12 months** | Monthly totals. Hover over a bar for details; select it to filter the report to that month |
| **Products** | Items in the selected period. Select one to see its price, delivery share and voucher share |
| **Counted / Not counted** | Switch between items included in the total and items excluded from it |

### Exporting

Select **Export** in the Products section and choose **Excel**, **CSV** or **PDF**. The export reflects the current period and search.

### Report history

Open **⋯ → All my reports**, or select the past reports link under the scan date. Reports can be viewed or deleted individually, or all at once.

---

## Which items are counted

Only completed purchases are included in the total. Other items are listed under **Not counted** with one of the following reasons:

| Label | Reason |
|---|---|
| **Cancelled** | The order was cancelled |
| **Refunded** | The payment was refunded |
| **Returned** | The item was returned |
| **Refund in progress** | A return or refund is being processed; it is checked again on the next update |
| **Not delivered yet** | The order is still in transit; it is added once delivered |
| **Unpaid** | Payment has not been made |
| **Delivery failed** | The item was not delivered |
| **No status found** | The order page did not state a status, so the item is excluded |

Partial refunds are deducted from the item's amount; the item itself remains in the total.

---

## Privacy and security

The extension reads only your Daraz orders, only when you start a scan, and keeps all data on your device.

- **Limited access.** It reads only your order list and order detail pages on Daraz. It does not access your profile, addresses, payment methods, cart, messages or any other website.
- **Read-only.** It never places, cancels or modifies orders, and never submits forms. Its only interaction with Daraz is moving to the next page of your order list.
- **No data collection.** There is no account, server, analytics, advertising or tracking. The developer has no access to your data.
- **Temporary copy only.** While a My Orders page is open, the order information that page loads is kept in that tab's memory so a scan can use it. It is discarded when you leave the page and is never saved or sent.
- **No personal details stored.** Names, addresses, phone numbers and payment details are never saved.
- **User control.** Reports can be deleted at any time. Uninstalling the extension removes all stored data.
- **Transparency.** During a scan, **Details** under the receipt lists every page the extension opened. The source code is publicly available.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for details, or open **How it works & privacy** in the extension.

---

## Troubleshooting

| Issue | Solution |
|---|---|
| Scan button is disabled | Open My Orders on Daraz, then reopen the extension |
| "Sign in to Daraz to continue" | Sign in in the same tab, open My Orders and start the scan again |
| Daraz asks for verification | Select **Show the check**, complete it on the page, and the scan resumes automatically |
| An order did not load | Check your connection and select **Retry** |
| A total looks incorrect | Run **⋯ → All my reports → Start a full rescan**. If the issue persists, [open an issue](https://github.com/sandipshiwakoti/daraz-expense-tracker/issues) without including personal information |
| Country not supported | Only Nepal, Pakistan, Bangladesh and Sri Lanka are currently supported |

Daraz updates its pages from time to time. If orders stop being read correctly, an extension update is usually required; please [report it](https://github.com/sandipshiwakoti/daraz-expense-tracker/issues).

---

## Development

<details>
<summary>Build, test and project structure</summary>

### Commands

```sh
npm install           # install dependencies and copy country flags into public/flags
npm run dev           # start Chrome with the extension loaded and hot reload
npm run dev:firefox   # the same in Firefox
npm run build         # production build for Chrome and Edge in dist/chrome-mv3
npm run build:firefox # production build for Firefox in dist/firefox-mv3
npm run zip:all       # store packages: Chrome/Edge zip, Firefox zip and Firefox sources zip
npm test              # unit tests: spend rules, statuses, report logic, parser, history, pause/resume, security, release checks
npm run compile       # type-check
npm run store-assets  # generate store screenshots and promo images from the built pages with sample data
npm run store-preview # generate a local preview of the store listing (store-assets/listing-preview.html)
```

To release, update [CHANGELOG.md](CHANGELOG.md), then run `npm version <patch|minor|major>` and `git push --follow-tags`. GitHub Actions tests and packages the extension, creates a GitHub Release and submits it to each configured store. See [docs/PUBLISHING.md](docs/PUBLISHING.md) for store setup and [STORE_LISTING.md](STORE_LISTING.md) for listing text.

### Security model

The extension reads only the order list and order detail pages on `my.daraz.*`, using GET requests, and only after the user starts a scan. It never sends or submits data, and its own pages cannot contact any server.

These rules are enforced in `lib/daraz/guard.ts` and by the content security policy in `wxt.config.ts`, and verified by `tests/security.test.ts`, which fails the build if they are violated. See [SECURITY.md](SECURITY.md).

### Project structure

| Path | Purpose |
|---|---|
| `entrypoints/popup/` | Toolbar popup: first run, summary, scan actions |
| `entrypoints/daraz.content/` | Scan dialog on My Orders, rendered in a shadow root: `ScanModal`, `Finder`, `Reading`, `Timeline`, `WhileYouWait`, `Receipt`, `Done`, `Needs`, `ReadOnlyNote`, `Diagnostic` |
| `entrypoints/daraz-net.content.ts` | Runs in Daraz's page context to read the order data it receives |
| `entrypoints/sidepanel/` | Full report: `App`, `Summary`, `Products`, `History`, `Footer` |
| `entrypoints/background.ts` | Owns IndexedDB; stages scan results, saves pause state, commits new or updated reports, opens the side panel |
| `entrypoints/print/`, `entrypoints/privacy/` | PDF report page; "How it works & privacy" page |
| `lib/browser.ts` | Differences between Chrome/Edge and Firefox (side panel vs. sidebar) |
| `components/` | Shared UI: `Icon` / `Flag` / `RegionName` / `Brand`, `Menu`, `MonthBars`, `PausedScan`, `ConfirmBox`, `useReport` / `useScanActions` |
| `assets/tokens.css` | Design tokens (colours, shadows, fonts) shared by all pages and the scan dialog |
| `public/icons/`, `public/flags/` | SVG graphics (flags from [flag-icons](https://flagicons.lipis.dev), MIT, copied by `npm run flags`) |
| `lib/config.ts` | Settings: parser version, page limit, update window, timeouts (`TIMING`) |
| `lib/regions.ts` | Supported countries: domains, currency, number formatting |
| `lib/daraz/guard.ts` | Single network gateway: allowed pages, page log, permitted clicks |
| `lib/daraz/parser.ts` | Parsing of Daraz pages |
| `lib/daraz/scanner.ts` | Scan engine: order list, queue, detail pages, full vs. incremental, pause and resume, verification checks |
| `lib/status.ts` | Mapping of Daraz order statuses to counted / not counted, with reasons |
| `lib/spend.ts` | Spending rules: delivery and voucher allocation by price; which orders an update re-reads |
| `lib/report.ts` | Periods, monthly totals, ordering, CSV |
| `lib/db.ts` | Dexie schema: reports with history, orders and items; amounts stored as integer paisa |

### How scanning works

The scan runs in the content script on the user's My Orders tab, which has the user's Daraz session and a DOM for parsing (service workers have no `DOMParser`). Storage writes go through the background script, since IndexedDB belongs to the extension's origin.

The order list is read in a hidden same-origin frame, starting from page 1. Order numbers are not shown as text in the list, so they are taken from the responses the page receives (`daraz-net.content.ts`) and matched to the visible order cards for ordering. Each order's detail page is fetched and parsed; pages that render their data with scripts are loaded in the frame instead. If Daraz requests verification, the frame is shown so the user can complete it.

Progress is saved after each order. Pausing records the position; resuming skips the order list and continues from the next unread order, and all orders are committed to one report when the scan completes.

### Testing the parser against real orders

The parser matches visible labels such as "Subtotal", "Shipping Fee", "Total" and "Placed on" rather than CSS class names. To test it against real pages:

1. Open an order on Daraz, wait for it to load, and save the rendered page (DevTools → Elements → copy `<html>`) as `tests/fixtures/private/<orderNo>.html`.
2. Create `tests/fixtures/private/<orderNo>.json` containing Daraz's total in paisa, for example `{ "paidTotal": 425000 }`.
3. Run `npm test`. Include a single-item order, a multi-item order, a cancelled order and a refunded order.

`tests/fixtures/private/` is excluded from Git because these pages contain personal information.

</details>

---

## License

[MIT](LICENSE). Country flags from [flag-icons](https://flagicons.lipis.dev) (MIT).
