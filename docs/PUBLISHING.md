# Publishing

Releases are automated: pushing a version tag builds, tests and packages the extension, attaches the packages to a GitHub Release, and submits them to every store that has credentials configured.

| Store | Package | Status |
|---|---|---|
| Firefox Add-ons (addons.mozilla.org) | `*-firefox.zip` + `*-sources.zip` | Automated once credentials are set |
| Microsoft Edge Add-ons | `*-chrome.zip` (Edge is Chromium-based) | Automated once credentials are set |
| Chrome Web Store | `*-chrome.zip` | Planned; the workflow job skips until credentials are set |

Store listing text (description, permission justifications, privacy answers) is in [STORE_LISTING.md](../STORE_LISTING.md) and applies to every store.

---

## Releasing a version

1. Update [CHANGELOG.md](../CHANGELOG.md) with the changes under a new version heading.
2. Bump the version and create the tag in one step:
   ```sh
   npm version minor   # or patch / major; updates package.json and creates tag v1.x.0
   git push --follow-tags
   ```
3. The **Release** workflow (`.github/workflows/release.yml`) then:
   - checks the tag matches `package.json`, type-checks and runs every test (including the security and release checks);
   - builds the Chrome/Edge package, the Firefox package and the Firefox sources zip;
   - lints the Firefox package with Mozilla's `web-ext lint`;
   - creates a GitHub Release with the three zips;
   - submits to each configured store. Each store is a separate job, so one store failing doesn't block the others.
4. Each store reviews the update before it reaches users (usually from a few hours to a few days).

To build the packages locally: `npm run zip:all` (output in `dist/`).

---

## One-time setup

The first version must be submitted **manually** in each store: that creates the listing and the ID the automation needs. After that, every tag publishes automatically.

### 1. GitHub environment

1. Repository → **Settings → Environments → New environment**, named `stores`.
2. Optional but recommended: under **Deployment protection rules**, add yourself as a **required reviewer**. Every store submission then waits for your approval in the Actions tab.
3. Add the secrets below to this environment (not to the repository), so only the publishing jobs can read them.

### 2. Firefox Add-ons

**First submission**
1. Sign in at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) and choose **Submit a New Add-on → On this site**.
2. Upload `dist/daraz-expense-tracker-<version>-firefox.zip` (from `npm run zip:firefox`).
3. When asked about source code, answer **Yes** and upload `dist/daraz-expense-tracker-<version>-sources.zip`.
4. Listing: use the name, summary and description from STORE_LISTING.md (Firefox's summary allows 250 characters; the short description fits). Category: **Shopping**. Support site: the GitHub issues URL. Privacy policy: paste the contents of [PRIVACY.md](../PRIVACY.md).
5. **Notes to reviewer**: paste the block below.

```
Build: Node 22, then `npm ci && npm run zip:firefox`. The output in dist/
matches the uploaded package. Built with WXT (Vite); no remote code.

What it does: reads the signed-in user's own Daraz order list and order
detail pages on my.daraz.com.np / .pk / .com.bd / .lk (GET only) when the
user starts a scan, and stores a spending report in IndexedDB. Nothing is
transmitted; extension pages have connect-src 'self'.

content-scripts/daraz-net.js runs in the page's MAIN world on those order
sites only. It copies the order data Daraz's own page receives and passes
it to the extension's content script in the same tab via postMessage
(same-origin). It never makes or modifies requests.

All network access goes through lib/daraz/guard.ts, which only allows the
two order page paths. tests/security.test.ts enforces this.

"Unsafe assignment to innerHTML" warnings: these are in React DOM
(react-dom's handler for the dangerouslySetInnerHTML prop, bundled into
content-scripts/daraz.js and chunks/config-*.js). The extension's own code
never uses dangerouslySetInnerHTML or innerHTML; tests/security.test.ts
fails the build if it does.
```

**API credentials**
1. Open [addons.mozilla.org/developers/addon/api/key](https://addons.mozilla.org/developers/addon/api/key/) and generate credentials.
2. Add to the `stores` environment:

| Secret | Value |
|---|---|
| `FIREFOX_EXTENSION_ID` | `daraz-expense-tracker@sandipshiwakoti` (the add-on ID in `wxt.config.ts`) |
| `FIREFOX_JWT_ISSUER` | "JWT issuer" from the API key page |
| `FIREFOX_JWT_SECRET` | "JWT secret" from the API key page |

> The add-on ID is permanent once published. Don't change `FIREFOX_ADDON_ID` in `wxt.config.ts` after the first submission.

### 3. Microsoft Edge Add-ons

**First submission**
1. Register (free) at [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) for the Microsoft Edge program.
2. **Create new extension** and upload `dist/daraz-expense-tracker-<version>-chrome.zip`.
3. Availability: Public; markets: all (or at least Nepal, Pakistan, Bangladesh and Sri Lanka).
4. Properties: category **Shopping**; privacy policy URL: `https://github.com/sandipshiwakoti/daraz-expense-tracker/blob/main/PRIVACY.md`; website and support URLs as in STORE_LISTING.md.
5. Store listing: use the description from STORE_LISTING.md, the screenshots in `store-assets/`, and `store-assets/logo-300x300.png` (Edge asks for a 300×300 logo).
6. Notes for certification: the "Test instructions" section of STORE_LISTING.md.

**API credentials**
1. In Partner Center: **Microsoft Edge → Publish API → Create API credentials**.
2. Add to the `stores` environment:

| Secret | Value |
|---|---|
| `EDGE_PRODUCT_ID` | Product ID from the extension's overview page in Partner Center |
| `EDGE_CLIENT_ID` | Client ID from the Publish API page |
| `EDGE_API_KEY` | API key from the Publish API page (it expires; renew it there when it does) |

### 4. Chrome Web Store (later)

1. Register a developer account (one-time USD 5 fee) and submit the first version manually, following STORE_LISTING.md.
2. Set up API access with a Google Cloud service account, following the Chrome section of the [publish-browser-extension guide](https://github.com/aklinker1/publish-browser-extension), which the workflow uses.
3. Add to the `stores` environment: `CHROME_EXTENSION_ID`, `CHROME_PUBLISHER_ID`, `CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL`, `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY`.

Until these exist, the Chrome job logs "credentials not set; skipping".

---

## Checking credentials without publishing

With the secrets in a local `.env` file (git-ignored):

```sh
npm run zip:all
npx wxt submit --dry-run --firefox-zip dist/*-firefox.zip --firefox-sources-zip dist/*-sources.zip --edge-zip dist/*-chrome.zip
```

`--dry-run` checks authentication only; nothing is uploaded.

## Before every release

- `ONLY_LIST_PAGE` is `null` and `MAX_LIST_PAGES` is `Infinity` in `lib/config.ts` (the release tests fail otherwise).
- `CHANGELOG.md` has the new version.
- If the store images changed, regenerate them with `npm run store-assets` and update them in each store's dashboard (images are not uploaded by the workflow).
