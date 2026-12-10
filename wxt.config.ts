import { defineConfig } from 'wxt';
import { ASSET_FOLDERS } from './lib/assets';
import { ORDER_PAGE_MATCHES } from './lib/regions';

/**
 * Locks down the extension's own pages (popup, side panel, PDF report,
 * background): only the extension's bundled scripts may run, and they can't
 * contact any server (connect-src 'self'). Product photos may load from https;
 * images can't run code. Production only: dev mode needs WXT's live-reload server.
 */
const EXTENSION_PAGES_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "connect-src 'self'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  "style-src 'self' 'unsafe-inline'"
].join('; ');

/** Firefox add-on ID: permanent once published on addons.mozilla.org. */
const FIREFOX_ADDON_ID = 'daraz-expense-tracker@sandipshiwakoti';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Visible folder so it shows in the Load unpacked picker on macOS.
  outDir: 'dist',
  zip: {
    // The sources zip (uploaded to Firefox Add-ons for review) does NOT
    // follow .gitignore. Keep out real saved order pages (they hold names and
    // addresses), local secrets, and files reviewers don't need to build.
    excludeSources: ['tests/fixtures/private/**', '.env*', '**/*.log', 'store-assets/**', 'dist/**', '.output/**']
  },
  manifest: ({ mode, browser }) => {
    const firefox = browser === 'firefox';
    return {
      name: 'Daraz Expense Tracker',
      short_name: 'Daraz Expenses',
      description: "Calculate your total Daraz spending, including delivery fees and vouchers. Your order data never leaves your browser.",
      ...(firefox ? {} : { minimum_chrome_version: '116' }),
      action: { default_title: 'Daraz Expense Tracker' },
      // storage: the report, kept in this browser. sidePanel (Chrome, Edge):
      // the full report. Firefox shows it in its sidebar instead, which needs
      // no permission (WXT turns the sidepanel entrypoint into sidebar_action).
      // No "tabs": the address of a tab is only visible on the Daraz order
      // sites below, which is all the extension needs.
      permissions: firefox ? ['storage'] : ['storage', 'sidePanel'],
      // Only Daraz's order pages (my.daraz.*) in each supported country
      // (lib/regions.ts). No other site, and not Daraz's shopping pages.
      host_permissions: ORDER_PAGE_MATCHES,
      // Fonts and graphics the scan modal shows on Daraz's order pages.
      web_accessible_resources: [{ resources: ASSET_FOLDERS, matches: ORDER_PAGE_MATCHES }],
      ...(firefox
        ? {
            browser_specific_settings: {
              gecko: {
                id: FIREFOX_ADDON_ID,
                // 140: the first version with data_collection_permissions (below). Also
                // covers content scripts in the page's own world ("world": "MAIN", 128+).
                strict_min_version: '140.0',
                // Required for new Firefox add-ons: this one collects and transmits nothing.
                data_collection_permissions: { required: ['none'] }
              },
              // Android gained data_collection_permissions in 142. Listed as desktop-only on
              // addons.mozilla.org (the report uses the sidebar), but the minimum stays accurate.
              gecko_android: { strict_min_version: '142.0' }
            }
          }
        : {}),
      ...(mode === 'production' ? { content_security_policy: { extension_pages: EXTENSION_PAGES_CSP } } : {})
    };
  }
});
