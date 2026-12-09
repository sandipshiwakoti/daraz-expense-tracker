import { Brand } from '@/components/icons';
import { SOURCE_CODE_URL } from '@/lib/config';
import { REGIONS } from '@/lib/regions';

/** Plain-language account of what the extension does and doesn't do, for people deciding whether to trust it. */
export function App() {
  const sites = REGIONS.map((r) => `my.${r.domain}`);
  return (
    <main className="doc">
      <Brand tile={48} mark={32} fontSize={24} />
      <h1>How it works, and what it never does</h1>
      <p className="lead">
        Daraz Expense Tracker adds up what you've really paid on Daraz. It reads your own order pages, the same ones you can open yourself,
        and keeps the results in this browser. Nothing about you leaves your computer.
      </p>

      <section>
        <h2>What it reads</h2>
        <p>Only two kinds of page, on Daraz's order site in your country ({sites.join(', ')}):</p>
        <ul>
          <li><strong>Your order list</strong>, <code>/customer/order/index</code>, page by page.</li>
          <li><strong>Each order's details</strong>, <code>/customer/order/view/?tradeOrderId=…</code>.</li>
        </ul>
        <p>
          Not your profile, addresses, payment methods, cart, wishlist or messages. The extension's code refuses to open any other address,
          and its permissions don't cover any other site, including Daraz's shopping pages.
        </p>
      </section>

      <section>
        <h2>How it reads them</h2>
        <ul>
          <li>Only when you press Scan, in the My Orders tab you're on, using your existing Daraz sign-in. It never asks for your password.</li>
          <li><strong>Read-only.</strong> It never buys, cancels, returns, reviews or changes anything, and never submits a form. The only thing it clicks is the order list's next-page button.</li>
          <li>One page at a time, a few seconds apart, so Daraz isn't flooded.</li>
          <li>The scan screen lists every page it opened, as it happens, so you can check.</li>
        </ul>
      </section>

      <section>
        <h2>What it keeps</h2>
        <p>
          For each product: its name, photo link, price, quantity, its share of delivery and vouchers, the order date, order number and status.
          Never your name, address, phone number or payment details.
        </p>
        <p>
          It's stored only in this browser. <strong>Clear report</strong> in the side panel deletes it, and removing the extension deletes it too.
        </p>
      </section>

      <section>
        <h2>What it never does</h2>
        <ul>
          <li>Send your data anywhere. There's no server, account, analytics, advertising or tracking.</li>
          <li>Contact the internet from its own pages. A browser security rule blocks the popup, side panel and report from connecting to any server.</li>
          <li>Run code from the internet. Everything it runs ships inside the extension, and Chrome doesn't allow extensions to load code from elsewhere.</li>
          <li>Run on any website other than Daraz's order pages listed above.</li>
        </ul>
      </section>

      <section>
        <h2>Permissions, and why</h2>
        <dl>
          <dt>Storage</dt>
          <dd>Keeps your report in this browser.</dd>
          <dt>Side panel</dt>
          <dd>Shows the full report next to the page.</dd>
          <dt>Access to {sites.join(', ')}</dt>
          <dd>Reads your order list and order details there, and only there.</dd>
        </dl>
      </section>

      <section>
        <h2>Check it yourself</h2>
        <ul>
          <li>During a scan, open <strong>Pages this scan opened</strong> on the scan screen to see every page, with its address.</li>
          <li>Open Chrome's DevTools on the Daraz tab, go to the Network tab, and watch a scan: only Daraz's own order pages and Daraz's own requests appear.</li>
          {SOURCE_CODE_URL ? (
            <li>
              Read the source code: <a href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">{SOURCE_CODE_URL.replace(/^https:\/\//, '')}</a>.
              Its automated tests fail if code that sends data, submits forms or opens other pages is ever added.
            </li>
          ) : (
            <li>The source code is open, and its automated tests fail if code that sends data, submits forms or opens other pages is ever added.</li>
          )}
        </ul>
      </section>
    </main>
  );
}
