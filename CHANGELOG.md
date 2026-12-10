# Changelog

## Unreleased

- **Pause and continue scans.** Pause keeps every order read so far; Continue picks up from the next order, on the page or later from the extension. A scan left part-way can be continued too, or discarded.
- **Check new orders** (was Update).
- New look: Daraz orange on neutral greys, one typeface, redesigned scan screens and report.
- **Firefox and Microsoft Edge** support. Firefox shows the report in its sidebar.
- Products whose status Daraz states only for their package (for example "Package delivered") are now counted correctly.
- Recovers cleanly when the extension is reloaded or updated during a scan.

## 1.0.0

First release.

- Scan your Daraz order history (Nepal, Pakistan, Bangladesh, Sri Lanka) and see what you really spent: item prices plus delivery, minus vouchers.
- Report with this month, 3 months, this year, all time or custom dates; 12-month bars; every product with its photo, in Daraz's own order.
- Only completed purchases count. Cancelled, refunded, returned, unpaid and undelivered items are shown separately with the reason; partial refunds are taken off.
- **Update** reads only new orders and ones that could still change; **Full rescan** starts a new report and keeps the old one in **All my reports**.
- Export to Excel, CSV or PDF.
- Private by design: reads only your order list and order pages, never changes anything, keeps everything in your browser. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).
