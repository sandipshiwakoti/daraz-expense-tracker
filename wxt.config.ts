import { defineConfig } from 'wxt';
import { ALL_SITE_MATCHES, ORDER_PAGE_MATCHES } from './lib/regions';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  // Visible folder so it shows in the Load unpacked picker on macOS.
  outDir: 'dist',
  manifest: {
    name: 'Daraz Expense Tracker',
    short_name: 'Daraz Expenses',
    description: "See what you've really spent on Daraz, including delivery fees and vouchers. Everything stays in your browser.",
    minimum_chrome_version: '116',
    action: { default_title: 'Daraz Expense Tracker' },
    permissions: ['storage', 'sidePanel', 'tabs'],
    // Every supported Daraz country (lib/regions.ts). Order pages live on
    // my.daraz.*; www is included so the popup can recognise any Daraz tab.
    host_permissions: ALL_SITE_MATCHES,
    web_accessible_resources: [{ resources: ['fonts/*'], matches: ORDER_PAGE_MATCHES }]
  }
});
