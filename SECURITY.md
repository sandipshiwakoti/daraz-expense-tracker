# Security

Daraz Expense Tracker reads your own Daraz orders while you're signed in, so it's built to do as little as possible, and to make that checkable.

## Guarantees, and where they're enforced

| Guarantee | Enforced by |
|---|---|
| Opens only the order list (`/customer/order/index`) and order detail pages (`/customer/order/view/?tradeOrderId=<digits>`) on `my.daraz.*` | `lib/daraz/guard.ts`: every request and hidden-page load goes through `assertAllowed`; anything else throws before a request is made |
| Reads only (GET); never posts, submits forms or sends data | `readPage` only does GET with no body; `clickNextPage` refuses anything that would submit a form or leave the order list |
| Clicks only the order list's next-page control | `clickNextPage` in `lib/daraz/guard.ts` |
| The extension's own pages can't contact any server | Content Security Policy in `wxt.config.ts`: `connect-src 'self'`, `script-src 'self'`, `object-src 'none'`, `form-action 'none'` |
| No remote code | Manifest V3 forbids it; no `eval`/`new Function`; fonts and code are bundled |
| Runs only on Daraz's order sites | `host_permissions` and content script `matches` are the four `my.daraz.*` sites (`lib/regions.ts`) |
| Smallest permissions | `storage` and `sidePanel` only (Firefox: `storage` only; its sidebar needs no permission). No `tabs`, cookies, history, downloads, scripting or web-request permissions |
| A scan can't be started by a link | Starting from a page load needs a one-time code issued by the extension (`scan:checkToken` in `entrypoints/background.ts`) |
| No HTML injection | UI is rendered by React; no `innerHTML`; product photos must be `https:` (`safeImageUrl`) |
| Data stays in the browser | IndexedDB in the extension's own storage; nothing is uploaded |
| Firefox declares no data collection | `browser_specific_settings.gecko.data_collection_permissions: { required: ['none'] }` in `wxt.config.ts` |
| No personal data in the repository | `tests/no-personal-data.test.ts` fails on real-looking order numbers or email addresses; real saved pages stay in the git-ignored `tests/fixtures/private/`, which is also excluded from the Firefox sources zip |

`tests/security.test.ts` reads the source and **fails the build** if network calls appear outside the guard, if POST/PUT/PATCH/DELETE, beacons, sockets or new XHRs appear anywhere, if code is run from text, if raw HTML is injected, if extra browser APIs are used, if new web addresses are added, or if the permissions or security policy are loosened. It also tests the guard against lookalike addresses, extra query values, other paths and other schemes.

Run it with `npm test`.

## How reading works

- The scan runs in the content script on your My Orders tab. Order detail pages are fetched with GET and parsed; if a page only shows its data after its scripts run, it's loaded in a hidden frame on the same site and read there.
- A small script runs in Daraz's page (`entrypoints/daraz-net.content.ts`) to **read** the responses Daraz's own page receives (its order list data). It never starts a request, never changes one, and only passes data to the extension within the same tab.
- Results are held until the scan finishes, then saved to the extension's IndexedDB in one step.

## What's out of scope

- Daraz's own page scripts run as usual on Daraz's pages; the extension doesn't control what Daraz itself loads.
- Anyone with access to your unlocked computer and browser profile can see the report, as with any data in your browser.

## Reporting a problem

Please report security issues privately through the repository's security advisory feature ("Report a vulnerability") rather than a public issue. Include steps to reproduce if you can.
