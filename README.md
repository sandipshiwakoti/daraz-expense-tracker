# Daraz Expense Tracker

Chrome extension (MV3) that totals what you actually paid on Daraz (Nepal, Pakistan, Bangladesh and Sri Lanka), including delivery fees and vouchers, read from each order's detail page. Everything stays in the browser.
## Run it

```sh
npm install
npm run dev      # opens Chrome with the extension loaded and hot reload
npm run build    # production build in dist/chrome-mv3 (Load unpacked from chrome://extensions)
npm test         # spend rules, report maths, parser
npm run compile  # type-check
```

## Layout

| Path                         | What                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `entrypoints/popup/`         | Toolbar popup: first run, and the summary after a scan                         |
| `entrypoints/daraz.content/` | Scan modal on My Orders (`my.daraz.*`), in a shadow root                       |
| `entrypoints/sidepanel/`     | Full report: periods, summary, month chart, products, CSV                      |
| `entrypoints/background.ts`  | Owns IndexedDB, saves the queue after every order, opens the side panel        |
| `lib/regions.ts`             | Supported countries: addresses, currency, number grouping. Add a country here  |
| `lib/daraz/parser.ts`        | **Everything that knows how Daraz pages look**                                 |
| `lib/daraz/scanner.ts`       | Scan engine: list → queue → detail pages, 2–3 s apart, resume, checks          |
| `lib/spend.ts`               | Spend rules: leave out cancelled/refunded, split delivery and voucher by price |
| `lib/report.ts`              | Periods (month, 3 months, year, custom), month bars, CSV                       |
| `lib/db.ts`                  | Dexie schema: `orders`, `items`, `scanState`; money as integer paisa           |

## How a scan reads Daraz

The scan runs in the content script on the Daraz tab. That is the only place that has your Daraz session and a DOM to parse with (service workers have no `DOMParser`). Every write goes through the background, because IndexedDB belongs to the extension's origin.

For each order, the scan first fetches the detail page. If the numbers aren't in the fetched HTML, it loads the page in a hidden same-origin frame and waits for it to render. When Daraz shows a check, that frame is the page that gets unblurred, so you can solve it there.

## Checking the parser against real orders (build step 1)

The parser was written before any real Daraz pages were saved. It matches labels such as "Subtotal", "Shipping Fee", "Total" and "Placed on", not class names, and it passes on synthetic pages. Before relying on the totals:

1. Open an order on your Daraz site (e.g. my.daraz.pk), wait for it to load, then save the page as `tests/fixtures/private/<orderNo>.html`. Use DevTools → Elements → copy `<html>`, so you get the rendered page.
2. Add `tests/fixtures/private/<orderNo>.json` with Daraz's total in paisa: `{ "paidTotal": 425000 }`.
3. Run `npm test`. Save a single-item order, a multi-item order, a cancelled order and a refunded order.

`tests/fixtures/private/` is git-ignored, because those pages hold your name and address.
