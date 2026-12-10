# Chrome Web Store listing (draft)

## Name
Daraz Expense Tracker

## Short description (132 characters max)
See what you've really spent on Daraz, with delivery and vouchers. Reads your own orders; everything stays in your browser.

## Category
Productivity

_(Shopping also fits; Productivity is where expense and budgeting tools are usually found.)_

## Detailed description

How much have you really spent on Daraz? Daraz Expense Tracker adds it up for you, including delivery fees and voucher savings, from your own order pages.

**How it works**
1. Open My Orders on Daraz (Nepal, Pakistan, Bangladesh or Sri Lanka).
2. Click the extension and press Scan.
3. Watch it read your orders one by one, then open the full report.
4. Come back any time and press "Check new orders": it reads only new orders and ones that could still change.

**What you get**
• Your total spend, with item prices, delivery fees and vouchers broken out
• Month-by-month bars and filters: this month, 3 months, this year, all time, or any dates
• Every product with its photo, sorted the same way as your Daraz order list
• Cancelled, refunded, returned and undelivered items kept out of your total, and listed with the reason
• Quick updates, and your past reports kept so you can look back
• Export to Excel, CSV or PDF

**Private by design**
• Reads only your order list and order detail pages. Nothing else on Daraz, and no other website.
• Read-only: never buys, cancels or changes anything. The only thing it clicks is the order list's next-page button.
• Your report stays in your browser. No account, no server, no analytics, no tracking.
• The extension's own pages are blocked from connecting to the internet.
• The scan screen shows every page it opened, so you can check.
• Open source: read the code and run its security tests yourself.

Not affiliated with or endorsed by Daraz.

## Single purpose
Totals the user's own Daraz purchases from their order pages and shows a spending report.

## Permission justifications
- **storage**: Saves the user's spending report in their browser so it's there next time.
- **sidePanel**: Shows the full spending report beside the Daraz page.
- **Host permission, my.daraz.com.np / my.daraz.pk / my.daraz.com.bd / my.daraz.lk**: Reads the user's order list and order detail pages on these sites, when the user presses Scan. No other pages or sites.

## Remote code
No. All code is bundled with the extension.

## Data usage (privacy practices tab)
- Data collected: **none sent off the device.** Purchase history (product names, prices, dates, order numbers) is read and stored locally only, to show the user's own report.
- Not sold to third parties. Not used or transferred for purposes unrelated to the single purpose. Not used for creditworthiness or lending.
- Privacy policy URL: https://github.com/sandipshiwakoti/daraz-expense-tracker/blob/main/PRIVACY.md

## Store images (in `store-assets/`, made by `npm run store-assets`)
All from the real extension pages, filled with made-up sample orders. Upload the screenshots in this order:

| File | Size | Slot |
|---|---|---|
| `screenshot-1-overview.png` | 1280×800 | Screenshot 1: what it is |
| `screenshot-2-breakdown.png` | 1280×800 | Screenshot 2: items, delivery, vouchers |
| `screenshot-3-honest.png` | 1280×800 | Screenshot 3: cancelled/refunded kept out, with reasons |
| `screenshot-4-update.png` | 1280×800 | Screenshot 4: Check new orders and past reports |
| `screenshot-5-private.png` | 1280×800 | Screenshot 5: privacy |
| `promo-small-440x280.png` | 440×280 | Small promo tile (required) |
| `marquee-1400x560.png` | 1400×560 | Marquee promo tile (optional; used if featured) |
| `public/icon/128.png` | 128×128 | Store icon |

Banner wording lives in `scripts/store-assets/slides.mjs`.

## Previewing the listing
- **Rough local mock-up:** `npm run store-preview`, then open `store-assets/listing-preview.html` in Chrome. Built from this file, so edit here and re-run.
- **The real page, privately:** upload to the developer dashboard and set **Distribution → Visibility** to **Unlisted** (anyone with the link) or **Private** (only testers you add). It goes through review first; switch to **Public** when ready.

## Releasing a version
1. Update `version` in `package.json` and add a section to `CHANGELOG.md`.
2. `npm test` (includes the security and release checks) and `npm run compile`.
3. Commit, then tag and push: `git tag v1.0.0 && git push && git push --tags`.
4. GitHub Actions (`.github/workflows/release.yml`) builds the zip and attaches it to a GitHub Release.
5. Upload that same zip (`daraz-expense-tracker-<version>-chrome.zip`) in the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole).

## Before the first submission
- [x] `SOURCE_CODE_URL` points to the public repository
- [x] `MAX_LIST_PAGES` is `Infinity` (tests/release.test.ts checks this)
- [x] Licence (MIT), privacy policy, security policy, changelog
- [x] Screenshot and promo tile
- [x] Store zip builds with no source maps, tests or source files (387 KB)
- [ ] Push the repository so PRIVACY.md is reachable at the URL above
- [ ] Register a Chrome Web Store developer account (one-time USD 5 fee) and fill in this listing
- [ ] Trademark: the listing says "Not affiliated with or endorsed by Daraz"; if the store questions the name, rename to "Expense Tracker for Daraz" (PLAN.md risk table)
