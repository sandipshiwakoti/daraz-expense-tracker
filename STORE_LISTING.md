# Chrome Web Store listing (draft)

## Name
Daraz Expense Tracker

## Short description (132 characters max)
See what you've really spent on Daraz, with delivery and vouchers. Reads your own orders; everything stays in your browser.

## Category
Productivity (alternative: Shopping)

## Detailed description

How much have you really spent on Daraz? Daraz Expense Tracker adds it up for you, including delivery fees and voucher savings, from your own order pages.

**How it works**
1. Open My Orders on Daraz (Nepal, Pakistan, Bangladesh or Sri Lanka).
2. Click the extension and press Scan.
3. Watch it read your orders one by one, then open the full report.

**What you get**
• Your total spend, with item prices, delivery fees and vouchers broken out
• Month-by-month bars and filters: this month, 3 months, this year, all time, or any dates
• Every product with its photo, sorted the same way as your Daraz order list
• Cancelled, refunded, returned and undelivered items kept out of your total, and listed with the reason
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
- Privacy policy URL: host `PRIVACY.md` (for example on the repository or GitHub Pages) and link it here.

## Before submitting
- [ ] Set `SOURCE_CODE_URL` in `lib/config.ts` to the public repository
- [ ] `MAX_LIST_PAGES` in `lib/config.ts` is `Infinity`
- [ ] `npm test` passes (includes the security checks)
- [ ] Screenshots: popup, scan in progress (with "Pages this scan opened" expanded), side panel report, privacy page
- [ ] Privacy policy hosted and linked
- [ ] Trademark: the listing says "Not affiliated with or endorsed by Daraz"; consider "Expense Tracker for Daraz" if the store questions the name (PLAN.md risk table)
