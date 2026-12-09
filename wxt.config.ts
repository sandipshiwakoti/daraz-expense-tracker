import { defineConfig } from 'wxt';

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
    // Order pages live on my.daraz.com.np; www is included so the popup can
    // recognise a Daraz tab the user already has open.
    host_permissions: ['https://www.daraz.com.np/*', 'https://my.daraz.com.np/*'],
    web_accessible_resources: [
      { resources: ['fonts/*'], matches: ['https://my.daraz.com.np/*'] }
    ]
  }
});
