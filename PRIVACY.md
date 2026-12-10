# Privacy Policy

**Daraz Expense Tracker**
Last updated: 10 December 2026

## Summary

Daraz Expense Tracker reads your Daraz order pages in your browser, stores the results in your browser, and sends nothing to anyone. The developer does not collect, receive or have access to any of your data.

## Information the extension reads

When you start a scan from Daraz's My Orders page, the extension reads the following pages on Daraz's order site for your country (`my.daraz.com.np`, `my.daraz.pk`, `my.daraz.com.bd` or `my.daraz.lk`):

- your order list: `/customer/order/index`
- each order's detail page: `/customer/order/view/?tradeOrderId=…`

These pages are read using your existing Daraz sign-in, in the same way they load when you open them yourself. The extension never asks for, sees or stores your Daraz password.

The extension does not read your profile, addresses, payment methods, cart, wishlist, messages or any page outside the two listed above, and it has no access to any other website.

### Temporary copy on the My Orders page

Daraz's My Orders pages load their order information in the background. While such a page is open, a small part of the extension keeps a temporary copy of that order information in the memory of that browser tab, so that a scan can use it. This copy:

- stays inside that tab and is discarded when you leave the page or close the tab;
- is not saved, and is used only if you start a scan;
- is never sent outside your browser.

## Information the extension stores

When a scan completes, the extension saves the following for each product in your orders:

- product name, variant (such as colour or size), photo address, price and quantity;
- its share of the order's delivery fee and voucher discounts;
- order number, order date and status;
- which Daraz country the order is from.

While a scan is in progress or paused, it also keeps the scan's position, the orders read so far, and the product names and photo addresses of orders still to be read, so the scan can be continued later.

The extension **never stores** your name, delivery address, phone number, email address or payment details.

All of this is stored **only in your browser**, in the extension's local storage on your device. It is not synced to other devices or to your Google account.

## Information the extension shares

None. The extension has no server, user accounts, analytics, advertising or tracking. It does not sell, transfer or share any data with anyone, including the developer.

The extension's own pages (popup, side panel and printable report) are blocked from connecting to any server by their Content Security Policy.

### Product photos

Product photos in the report are loaded directly from Daraz's image servers, as on Daraz's own pages. As with any image on the web, those servers receive a standard request for the image.

### Exports

When you export a report (CSV, Excel or PDF), your browser saves the file to your device. What happens to it afterwards is under your control.

## Deleting your data

- **Delete this report** (side panel → ⋯ menu) removes the report you are viewing.
- **Delete all** (side panel → ⋯ → All my reports) removes every report and any paused scan.
- **Discard** removes a paused scan's progress.
- **Removing the extension** from Chrome deletes all of its stored data.

## Children's privacy

The extension is not directed at children and does not knowingly process information about children. It processes only data already in the user's own Daraz account, on the user's own device.

## Verifying these statements

The extension is open source. Its automated tests fail if code that sends data, submits forms or opens pages other than those listed above is ever added. See [SECURITY.md](SECURITY.md) for how each guarantee is enforced.

## Changes to this policy

Any change will be published here with a new date. Changes that would reduce your privacy will not be made without a corresponding update to the extension's store listing.

## Contact

For questions or concerns, open an issue at https://github.com/sandipshiwakoti/daraz-expense-tracker/issues. To report a security issue privately, use the repository's "Report a vulnerability" feature.

Daraz Expense Tracker is an independent project and is not affiliated with, endorsed by or connected to Daraz.
