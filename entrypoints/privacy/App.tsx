import { Brand } from '@/components/Icon';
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
        Daraz Expense Tracker calculates what you have spent on Daraz from your own order pages, and keeps the results in this browser.
        Nothing about you is sent anywhere, and the developer has no access to your data.
      </p>

      <section>
        <h2>What it reads</h2>
        <p>Two kinds of page, on Daraz's order site for your country ({sites.join(', ')}):</p>
        <ul>
          <li><strong>Your order list</strong>, <code>/customer/order/index</code>, page by page.</li>
          <li><strong>Each order's details</strong>, <code>/customer/order/view/?tradeOrderId=…</code>.</li>
        </ul>
        <p>
          It does not read your profile, addresses, payment methods, cart, wishlist or messages. The extension's code refuses any other
          address, and its permissions do not cover any other website, including Daraz's shopping site.
        </p>
      </section>

      <section>
        <h2>How it reads them</h2>
        <ul>
          <li>Only when you start a scan, in the My Orders tab you are using, with your existing Daraz sign-in. It never asks for your password.</li>
          <li><strong>Read-only.</strong> It never places, cancels, returns, reviews or changes anything, and never submits a form. Its only interaction with Daraz is moving to the next page of your order list.</li>
          <li>One page at a time, a few seconds apart, to avoid putting load on Daraz.</li>
          <li>During a scan, <strong>Details</strong> under the receipt lists every page it opened, with its address.</li>
          <li>
            While a My Orders page is open, the extension keeps a temporary copy of the order information that page loads, in that tab's
            memory, so a scan can use it. It is discarded when you leave the page and is never saved or sent.
          </li>
        </ul>
      </section>

      <section>
        <h2>What it keeps</h2>
        <p>
          For each product: its name, variant, photo address, price, quantity, its share of delivery and vouchers, and the order's number,
          date and status. Never your name, address, phone number, email or payment details.
        </p>
        <p>
          Everything is stored only in this browser. <strong>Delete this report</strong> and <strong>Delete all</strong> in the side panel
          remove it, and removing the extension deletes all of it.
        </p>
      </section>

      <section>
        <h2>What it never does</h2>
        <ul>
          <li>Send your data anywhere. There is no server, account, analytics, advertising or tracking.</li>
          <li>Connect to the internet from its own pages. A browser security policy blocks the popup, side panel and printable report from contacting any server.</li>
          <li>Run code from the internet. Everything it runs ships inside the extension; browsers do not allow extensions to load code from elsewhere.</li>
          <li>Run on any website other than the Daraz order sites listed above.</li>
        </ul>
      </section>

      <section>
        <h2>Permissions, and why</h2>
        <dl>
          <dt>Access to {sites.join(', ')}</dt>
          <dd>Reads your order list and order details, and shows the scan's progress on the My Orders page. Nothing else.</dd>
          <dt>Storage</dt>
          <dd>Keeps your report, and a paused scan's progress, in this browser.</dd>
          <dt>Side panel</dt>
          <dd>Shows the full report next to the Daraz page.</dd>
        </dl>
        <p>
          Your browser describes website access in general terms, such as being able to "read and change your data" on those sites. That is
          the standard wording for any extension that works on a website; this extension only reads your order pages.
        </p>
      </section>

      <section>
        <h2>Check it yourself</h2>
        <ul>
          <li>During a scan, open <strong>Details</strong> under the receipt to see every page the extension opened.</li>
          <li>Open your browser's developer tools on the Daraz tab, select the Network tab, and run a scan: only Daraz's own pages and requests appear.</li>
          {SOURCE_CODE_URL ? (
            <li>
              Read the source code at <a href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">{SOURCE_CODE_URL.replace(/^https:\/\//, '')}</a>.
              Its automated tests fail if code that sends data, submits forms or opens other pages is ever added.
            </li>
          ) : (
            <li>The source code is public, and its automated tests fail if code that sends data, submits forms or opens other pages is ever added.</li>
          )}
        </ul>
      </section>

      <p className="disclaimer">Daraz Expense Tracker is an independent project. It is not affiliated with, endorsed by or connected to Daraz.</p>
    </main>
  );
}
