# Chrome Web Store listing

Everything needed to fill in the Chrome Web Store developer dashboard. Text under each heading is ready to paste as-is.

> The store shows the detailed description as **plain text**: no Markdown. Headings are written in capitals and lists use "•" so they read well without formatting. Keep it that way when editing.

---

## Name
Daraz Expense Tracker

## Short description (132 characters max)
Calculate your total Daraz spending, including delivery fees and vouchers. Your order data never leaves your browser.

_This is also the `description` in `wxt.config.ts` (the store takes it from the manifest). Keep the two identical; `tests/release.test.ts` checks the length._

## Category
Shopping

_Alternative: Productivity. Shopping is where people browsing for Daraz-related tools will look._

## Language
English

## Detailed description

Daraz Expense Tracker shows how much you have spent on Daraz, calculated from your own order history. It adds up item prices, delivery fees and voucher discounts, so the total matches what you actually paid.

Supports Daraz Nepal, Pakistan, Bangladesh and Sri Lanka.

HOW IT WORKS

1. Sign in to Daraz and open My Orders.
2. Click the extension icon and select Scan my orders.
3. The extension reads your order list and each order's details, one page at a time. Progress, and every page it opens, are shown on screen.
4. Open the full report in Chrome's side panel.

After the first scan, "Check new orders" reads only new orders and orders whose status may still change.

FEATURES

• Total spending, with item cost, delivery fees and voucher savings shown separately
• This month, the last 3 months, this year, all time, or a custom date range
• A 12-month chart: select a month to see only that month
• Every product with its photo, in the same order as your Daraz order list
• Only completed purchases are counted. Cancelled, refunded, returned and undelivered items are listed separately, each with the reason
• Pause a scan and continue it later
• Previous reports are kept for comparison
• Export to Excel, CSV or PDF

YOUR DATA STAYS ON YOUR DEVICE

Your order history is personal. Daraz Expense Tracker is designed so that it cannot share it, and so that you can verify this yourself.

• Nothing is sent anywhere. There is no account, server, analytics, advertising or tracking. The developer has no way to see your orders.
• Reads only two kinds of page: your order list and your order detail pages on Daraz. It does not access your profile, addresses, payment methods, cart, messages or any other website.
• Read-only. It never places, cancels or changes orders and never submits forms. Its only interaction with Daraz is moving to the next page of your order list.
• Your orders are processed and saved only when you start a scan, and only from the tab you are using.
• Names, addresses, phone numbers and payment details are never saved.
• The extension's own pages are blocked from connecting to the internet by a browser security policy.
• During a scan, Details lists every page the extension opened.
• Open source. Automated tests in the public repository fail if code that sends data, submits forms or opens other pages is ever added.

ABOUT THE INSTALL WARNING

When you install, Chrome says the extension can "read and change your data" on my.daraz.com.np and the other Daraz order sites. This is Chrome's standard wording for any extension that works on a website. Daraz Expense Tracker uses this access only to read your order pages and to show the scan progress on the My Orders page. It has no access to any other website, including Daraz's shopping pages.

PERMISSIONS

• Access to my.daraz.com.np, my.daraz.pk, my.daraz.com.bd and my.daraz.lk: to read your order list and order details
• Storage: to keep your report in your browser
• Side panel: to show your report next to the Daraz page

Source code: https://github.com/sandipshiwakoti/daraz-expense-tracker
Privacy policy: https://github.com/sandipshiwakoti/daraz-expense-tracker/blob/main/PRIVACY.md

Daraz Expense Tracker is an independent project. It is not affiliated with, endorsed by or connected to Daraz.

---

## Privacy practices tab

### Single purpose
Calculates the user's total spending on Daraz from their own order pages and shows it as a report.

### Permission justifications

**storage**
Saves the user's spending report and scan progress in the browser's local storage, so the report is available the next time the user opens it and a paused scan can be continued. Nothing is synced or sent anywhere.

**sidePanel**
Displays the full spending report in Chrome's side panel, next to the Daraz page the user is on.

**Host permissions (https://my.daraz.com.np/\*, https://my.daraz.pk/\*, https://my.daraz.com.bd/\*, https://my.daraz.lk/\*)**
These are Daraz's account and order sites. When the user starts a scan, the extension reads the user's order list (/customer/order/index) and order detail pages (/customer/order/view/) on the site for their country, and shows the scan progress on the My Orders page. The code refuses any other address. No other site is requested, including Daraz's shopping site (www.daraz.*).

### Remote code
No, I am not using remote code. All JavaScript is bundled in the package; the extension's Content Security Policy allows only its own scripts.

### Data usage

The Chrome Web Store requires disclosing data an extension handles **even when it is only processed or stored on the user's device** ([User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)). Check exactly these:

- [x] **Financial and payment information**: purchase history (products, prices, delivery fees, vouchers, payment status) is read and stored locally to build the report
- [x] **Website content**: product names, photos and order details are read from the user's Daraz order pages

Leave the rest unchecked: no personally identifiable information (names, addresses, phone numbers and emails are never stored), no health, authentication, personal communications, location, web history or user activity.

Certify all three:
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

_The same applies to Microsoft Edge Add-ons, whose form mirrors Chrome's. Firefox is different: it counts only data transmitted off the device, so the Firefox manifest declares `data_collection_permissions: none`._

### Privacy policy URL
https://github.com/sandipshiwakoti/daraz-expense-tracker/blob/main/PRIVACY.md

---

## Test instructions (for the reviewer)

Paste into **Test instructions** in the dashboard:

The extension only works for a signed-in Daraz customer, on the My Orders page of one of: my.daraz.com.np, my.daraz.pk, my.daraz.com.bd, my.daraz.lk. No test account is provided because the extension reads the user's own order history.

Without an account, the reviewer can check:
1. The popup and side panel open and explain that a scan runs on the My Orders page.
2. "How it works & privacy" (in the popup and the side panel footer) describes exactly what is read and stored.
3. On any other website the extension does nothing; its permissions cover only the four my.daraz.* sites.

With an account: open My Orders, click the extension icon, select "Scan my orders". The scan reads the order list and each order's detail page (GET requests only), shows every page it opened under "Details", and saves the report locally. Chrome DevTools → Network on that tab shows only Daraz's own requests.

Source code, including security tests that fail on any outgoing data transfer: https://github.com/sandipshiwakoti/daraz-expense-tracker

---

## Store images

Generated from the real extension pages with sample data (`npm run store-assets`, output in `store-assets/`). Upload screenshots in this order:

| File | Size | Slot |
|---|---|---|
| `screenshot-1-overview.png` | 1280×800 | Screenshot 1: overview |
| `screenshot-2-breakdown.png` | 1280×800 | Screenshot 2: items, delivery and vouchers |
| `screenshot-3-honest.png` | 1280×800 | Screenshot 3: items that aren't counted, with reasons |
| `screenshot-4-update.png` | 1280×800 | Screenshot 4: Check new orders and past reports |
| `screenshot-5-private.png` | 1280×800 | Screenshot 5: privacy |
| `promo-small-440x280.png` | 440×280 | Small promo tile (required) |
| `marquee-1400x560.png` | 1400×560 | Marquee promo tile (optional; used if featured) |
| `public/icon/128.png` | 128×128 | Store icon |

Banner text and callouts are in `scripts/store-assets/slides.mjs`; sample data and product illustrations in `scripts/store-assets/mock.js`.

## Additional fields

| Field | Value |
|---|---|
| Homepage URL | https://github.com/sandipshiwakoti/daraz-expense-tracker |
| Support URL | https://github.com/sandipshiwakoti/daraz-expense-tracker/issues |
| Mature content | No |
| Distribution | Public; all regions (Daraz operates in NP, PK, BD and LK, but users may travel) |

---

## Previewing the listing

- **Local mock-up:** `npm run store-preview`, then open `store-assets/listing-preview.html` in Chrome. It is built from this file, so edit here and re-run.
- **The real page, privately:** upload to the developer dashboard and set **Distribution → Visibility** to **Unlisted** (anyone with the link) or **Private** (only listed testers). It is reviewed first; switch to **Public** when ready.

## Releasing a version

1. Update `version` in `package.json` and add a section to `CHANGELOG.md`.
2. Run `npm test` (includes the security and release checks) and `npm run compile`.
3. Commit, then tag and push: `git tag v1.0.0 && git push && git push --tags`.
4. GitHub Actions (`.github/workflows/release.yml`) builds the zip and attaches it to a GitHub Release.
5. Upload that zip (`daraz-expense-tracker-<version>-chrome.zip`) in the [developer dashboard](https://chrome.google.com/webstore/devconsole).

## Before the first submission

- [x] `SOURCE_CODE_URL` points to the public repository
- [x] `MAX_LIST_PAGES` is `Infinity` and `ONLY_LIST_PAGE` is `null` (checked by `tests/release.test.ts`)
- [x] Licence (MIT), privacy policy, security policy, changelog
- [x] Screenshots and promo tiles
- [ ] Push the repository so the privacy policy and source links above resolve
- [ ] Register a Chrome Web Store developer account (one-time USD 5 fee)
- [ ] Fill in the listing, privacy practices and test instructions from this file
- [ ] Trademark: the listing states it is independent of Daraz. If the store questions the name, rename to "Expense Tracker for Daraz"
