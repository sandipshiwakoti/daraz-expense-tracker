# Daraz Expense Tracker

Chrome extension (MV3) that totals what you actually paid on Daraz (Nepal, Pakistan, Bangladesh and Sri Lanka), including delivery fees and vouchers, read from each order's detail page. Everything stays in the browser.
## Trust and security

The extension only reads your order list and order detail pages on `my.daraz.*`, with GET requests, when you press Scan. It never posts or submits anything, and its own pages can't contact any server. Results stay in your browser. Every page a scan opens is listed on the scan screen.

These rules are enforced in `lib/daraz/guard.ts` and the security policy in `wxt.config.ts`, and checked by `tests/security.test.ts`, which fails the build if they're broken. Details: [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md) · store listing draft: [STORE_LISTING.md](STORE_LISTING.md).

## Run it

```sh
npm install
npm run dev      # opens Chrome with the extension loaded and hot reload
npm run build    # production build in dist/chrome-mv3 (Load unpacked from chrome://extensions)
npm test         # spend rules, report maths, parser
npm run compile  # type-check
```

## Layout

| Path | What |
|---|---|
| `entrypoints/popup/` | Toolbar popup: first run, and the summary with Update / Full rescan |
| `entrypoints/daraz.content/` | Scan modal on My Orders, in a shadow root: `ScanModal` (frame), `Reading`, `Timeline`, `WhileYouWait`, `Receipt`, `Done`, `Needs`, `ReadOnlyNote`, `Diagnostic` |
| `entrypoints/daraz-net.content.ts` | Runs in Daraz's page to read the order data it receives |
| `entrypoints/sidepanel/` | Full report: `App` (header, state), `Summary`, `Products`, `History` (all my reports), `Footer` |
| `entrypoints/background.ts` | Owns IndexedDB, stages a scan, commits it as a new or updated report, opens the side panel |
| `entrypoints/print/`, `entrypoints/privacy/` | PDF report page; "How it works & privacy" page |
| `components/` | Shared UI: `Icon` / `Flag` / `Brand`, `Menu`, `ConfirmBox`, and `useReport` / `useScanActions` hooks |
| `assets/tokens.css` | **Every colour, shadow and font**, shared by all pages and the scan modal |
| `public/icons/`, `public/flags/` | Graphics as SVG files (flags copied from [flag-icons](https://flagicons.lipis.dev), MIT, by `npm run flags`) |
| `lib/config.ts` | Settings: parser version, page limit, Update window, and every wait/time limit (`TIMING`) |
| `lib/regions.ts` | Supported countries: addresses, currency, number grouping. Add a country here |
| `lib/daraz/guard.ts` | **The only door to the network**: allowed pages, page log, safe clicks |
| `lib/daraz/parser.ts` | **Everything that knows how Daraz pages look** |
| `lib/daraz/scanner.ts` | Scan engine: list → queue → detail pages, Update vs full, stop, checks |
| `lib/status.ts` | Every Daraz status wording → counted or not, and why |
| `lib/spend.ts` | Spend rules: split delivery and voucher by price; what an Update re-reads |
| `lib/report.ts` | Periods, month bars, ordering like Daraz's list, CSV |
| `lib/db.ts` | Dexie schema: reports with history, their orders and items; money as integer paisa |

## How a scan reads Daraz

The scan runs in the content script on the Daraz tab. That is the only place that has your Daraz session and a DOM to parse with (service workers have no `DOMParser`). Every write goes through the background, because IndexedDB belongs to the extension's origin.

For each order, the scan first fetches the detail page. If the numbers aren't in the fetched HTML, it loads the page in a hidden same-origin frame and waits for it to render. When Daraz shows a check, that frame is the page that gets unblurred, so you can solve it there.

## Checking the parser against real orders (build step 1)

The parser was written before any real Daraz pages were saved. It matches labels such as "Subtotal", "Shipping Fee", "Total" and "Placed on", not class names, and it passes on synthetic pages. Before relying on the totals:

1. Open an order on your Daraz site (e.g. my.daraz.pk), wait for it to load, then save the page as `tests/fixtures/private/<orderNo>.html`. Use DevTools → Elements → copy `<html>`, so you get the rendered page.
2. Add `tests/fixtures/private/<orderNo>.json` with Daraz's total in paisa: `{ "paidTotal": 425000 }`.
3. Run `npm test`. Save a single-item order, a multi-item order, a cancelled order and a refunded order.

`tests/fixtures/private/` is git-ignored, because those pages hold your name and address.
