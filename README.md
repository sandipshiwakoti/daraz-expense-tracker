# Daraz Expense Tracker

**See how much you've really spent on Daraz**, including delivery fees and the money vouchers saved you.

A free Chrome extension for **Daraz Nepal, Pakistan, Bangladesh and Sri Lanka**. It reads your own order history, adds it all up, and shows you a clear report. Your information never leaves your computer.

> Not made by or connected to Daraz.

---

## What you get

- **Your real total.** Item prices plus delivery, minus vouchers, so the number matches what actually left your pocket.
- **A clear breakdown.** How much went on items, how much on delivery, and how much vouchers saved you.
- **Month by month.** See your busiest months at a glance, or pick this month, the last 3 months, this year, all time, or any dates you like.
- **Every product, with its photo,** in the same order as your Daraz order list. Search them, or sort by highest price.
- **Honest numbers.** Cancelled, refunded, returned and not-yet-delivered items are kept out of your total. You can still see them, with the reason for each.
- **Keep it up to date in seconds.** After the first scan, **Update** only looks at new orders and ones that could still change.
- **Your past reports are kept,** so you can look back or compare.
- **Save it.** Download your report as Excel, CSV or PDF.

---

## Install it

### From the Chrome Web Store (easiest)

_Coming soon._ Once it's published, open the store page, click **Add to Chrome**, and you're done.

### By hand, from GitHub (works today)

1. Go to the [**Releases** page](https://github.com/sandipshiwakoti/daraz-expense-tracker/releases) and download the latest `.zip` file.
2. Unzip it. You'll get a folder.
3. In Chrome, type `chrome://extensions` in the address bar and press Enter.
4. Turn on **Developer mode** (top-right switch).
5. Click **Load unpacked** and choose the folder you unzipped.
6. Click the puzzle-piece icon next to the address bar and **pin** Daraz Expense Tracker, so its icon is always visible.

> Seeing "Developer mode" is normal for extensions installed this way. It doesn't change anything else in your browser.

---

## How to use it

### Your first report

1. **Sign in to Daraz** as you normally do.
2. Open **My Orders**. (Click your name or account at the top of Daraz, then **My Orders**.)
3. Click the **Daraz Expense Tracker** icon in Chrome's toolbar, then **Scan my orders**.
4. Watch it work. It first finds all your orders, then reads them one by one. A big order history can take a few minutes; it tells you roughly how long, and you can switch to other tabs meanwhile.
5. When it's done, click **Open full report**.

> The scan only works on the **My Orders** page. If you're anywhere else, the button stays grey and tells you where to go.

### Pausing and continuing

Need to stop part-way? Click **Pause**. Every order read so far is kept. Click **Continue** on the page, or later open **My Orders** and click **Continue scan** in the extension, and it carries on from the next order. A scan left part-way (tab closed, browser quit) can be continued the same way. **Discard** throws that progress away; your reports are never touched.

### Keeping it up to date

Come back any time, open **My Orders**, and click **Check new orders**. It only reads new orders and ones that could still change (like an order on the way), so it's quick.

Want to start completely fresh? Use **Full rescan** instead. Your previous report is kept in **All my reports**.

### Reading your report

Click **Open full report** in the extension. The report opens beside the Daraz page.

| You'll see | What it means |
|---|---|
| **You paid** | The total that actually left your pocket for completed orders |
| **At checkout** | What the items themselves cost |
| **Delivery** | Delivery fees you paid |
| **Vouchers** | What vouchers, coupons and coins saved you |
| **Bars** | Your spending for each of the last 12 months |
| **Products** | Everything you bought, newest first. Tap one to see its price, delivery share and voucher share |
| **Excluded** switch | Shows items that aren't in your total, and why |

### Saving or sharing

Click the **download** icon at the top of the report and choose **Excel**, **CSV** or **PDF**. It saves exactly what you're looking at, including the period and any search.

### Your past reports

Click **⋯ → All my reports** (or "past reports" under the date). Open any report to look at it, or delete reports you don't need.

---

## Why isn't an item in my total?

Only **completed** purchases count, so your total is money you actually spent. Turn on the **Excluded** switch in the report to see the others:

| Label | Why it's not counted |
|---|---|
| **Cancelled** | The order was cancelled |
| **Refunded** | You got your money back |
| **Returned** | You sent it back |
| **Refund in progress** | A return or refund is being processed. It's checked again next time you update |
| **Not delivered yet** | Still on the way. It's added once delivered and you update |
| **Unpaid** | Not paid for yet |
| **Delivery failed** | It never reached you |
| **No status found** | The order page didn't say, so it's left out to be safe |

If you got **part** of your money back (a partial refund), the item stays in your total and the refunded amount is taken off.

---

## Is it safe? Your privacy

**Short answer: it only reads your Daraz orders, only when you press Scan or Update, and keeps everything on your computer.**

- **It only reads two kinds of page:** your order list and each order's details on Daraz. Nothing else on Daraz (not your profile, address, payment methods, cart or messages) and no other website.
- **It never changes anything.** It doesn't buy, cancel, return, review or click anything except the "next page" button on your order list.
- **Nothing is sent anywhere.** No account, no server, no ads, no tracking. The developer can't see your orders.
- **It never stores your name, address, phone number or payment details.**
- **You're in control.** Delete a report, or all of them, any time. Removing the extension deletes everything.
- **You can check.** During a scan, click **What does it read?** to see every page it opened. The code is open for anyone to read, right here.

More detail: open **How it works & privacy** at the bottom of the extension, or read [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

---

## Something not working?

| Problem | Try this |
|---|---|
| The scan button is grey | Open **My Orders** on Daraz first, then click the extension again |
| "Sign in to Daraz to continue" | Sign in to Daraz in the same tab, open My Orders, and scan again |
| "Daraz wants to check it's you" | Click **Show the check**, complete it on the page, and the scan carries on by itself |
| "Order didn't load" | Check your internet connection and click **Retry** |
| A number looks wrong | Try **⋯ → All my reports → Start a full rescan**. If it's still wrong, [open an issue](https://github.com/sandipshiwakoti/daraz-expense-tracker/issues) (please don't include personal details) |
| Your country isn't listed | Only Nepal, Pakistan, Bangladesh and Sri Lanka are supported for now |

Daraz's pages change from time to time. If the extension suddenly stops reading orders, an update to the extension will usually fix it. [Let us know](https://github.com/sandipshiwakoti/daraz-expense-tracker/issues).

---

## For developers

<details>
<summary>Build, test and project layout</summary>

### Run it

```sh
npm install      # also copies country flags into public/flags
npm run dev      # opens Chrome with the extension loaded and hot reload
npm run build    # production build in dist/chrome-mv3 (Load unpacked from chrome://extensions)
npm run zip      # zip for a GitHub release or the Chrome Web Store
npm test         # spend rules, status cases, report maths, parser, history, security and release checks
npm run compile  # type-check
npm run store-assets  # store screenshot and promo tile, from the real pages with sample data
npm run store-preview # local mock-up of the store listing: store-assets/listing-preview.html
```

Releasing: bump the version, update [CHANGELOG.md](CHANGELOG.md), then push a tag like `v1.0.1`. GitHub Actions builds the zip and attaches it to a release. Store submission steps are in [STORE_LISTING.md](STORE_LISTING.md).

### Trust and security

The extension only reads the order list and order detail pages on `my.daraz.*`, with GET requests, when the user presses Scan or Update. It never posts or submits anything, and its own pages can't contact any server.

These rules are enforced in `lib/daraz/guard.ts` and the security policy in `wxt.config.ts`, and checked by `tests/security.test.ts`, which fails the build if they're broken. Details: [SECURITY.md](SECURITY.md).

### Layout

| Path | What |
|---|---|
| `entrypoints/popup/` | Toolbar popup: first run, and the summary with Update / Full rescan |
| `entrypoints/daraz.content/` | Scan modal on My Orders, in a shadow root: `ScanModal`, `Reading`, `Timeline`, `WhileYouWait`, `Receipt`, `Done`, `Needs`, `ReadOnlyNote`, `Diagnostic` |
| `entrypoints/daraz-net.content.ts` | Runs in Daraz's page to read the order data it receives |
| `entrypoints/sidepanel/` | Full report: `App`, `Summary`, `Products`, `History`, `Footer` |
| `entrypoints/background.ts` | Owns IndexedDB, stages a scan, commits it as a new or updated report, opens the side panel |
| `entrypoints/print/`, `entrypoints/privacy/` | PDF report page; "How it works & privacy" page |
| `components/` | Shared UI: `Icon` / `Flag` / `Brand`, `Menu`, `ConfirmBox`, `useReport` / `useScanActions` |
| `assets/tokens.css` | Every colour, shadow and font, shared by all pages and the scan modal |
| `public/icons/`, `public/flags/` | Graphics as SVG files (flags from [flag-icons](https://flagicons.lipis.dev), MIT, copied by `npm run flags`) |
| `lib/config.ts` | Settings: parser version, page limit, Update window, every wait and time limit (`TIMING`) |
| `lib/regions.ts` | Supported countries: addresses, currency, number grouping. Add a country here |
| `lib/daraz/guard.ts` | The only door to the network: allowed pages, page log, safe clicks |
| `lib/daraz/parser.ts` | Everything that knows how Daraz pages look |
| `lib/daraz/scanner.ts` | Scan engine: list → queue → detail pages, Update vs full, pause and continue, checks |
| `lib/status.ts` | Every Daraz status wording → counted or not, and why |
| `lib/spend.ts` | Spend rules: split delivery and voucher by price; what an Update re-reads |
| `lib/report.ts` | Periods, month bars, ordering like Daraz's list, CSV |
| `lib/db.ts` | Dexie schema: reports with history, their orders and items; money as integer paisa |

### How a scan reads Daraz

The scan runs in the content script on the user's My Orders tab, the only place with their Daraz session and a DOM to parse with (service workers have no `DOMParser`). Writes go through the background, because IndexedDB belongs to the extension's origin.

The order list is read in a hidden same-origin frame from page 1. Daraz's list shows no order numbers as text, so they come from the responses the page receives (`daraz-net.content.ts`), matched to the cards on screen for ordering. Each order's details are fetched and parsed; if a page only shows its data after its scripts run, it's loaded in the frame instead. When Daraz shows a check, that frame is revealed so the user can solve it.

### Testing the parser against real orders

The parser matches labels such as "Subtotal", "Shipping Fee", "Total" and "Placed on", not class names. To check it against real pages:

1. Open an order on Daraz, wait for it to load, and save the rendered page (DevTools → Elements → copy `<html>`) as `tests/fixtures/private/<orderNo>.html`.
2. Add `tests/fixtures/private/<orderNo>.json` with Daraz's total in paisa: `{ "paidTotal": 425000 }`.
3. Run `npm test`. Save a single-item order, a multi-item order, a cancelled order and a refunded order.

`tests/fixtures/private/` is git-ignored, because those pages hold names and addresses.

</details>

---

Licence: [MIT](LICENSE). Country flags from [flag-icons](https://flagicons.lipis.dev) (MIT).
