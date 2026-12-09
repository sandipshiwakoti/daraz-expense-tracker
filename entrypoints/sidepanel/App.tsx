import { useEffect, useMemo, useRef, useState } from 'react';
import { DownloadIcon, StateIcon } from '@/components/icons';
import { openPrivacy, scanRunning, send, useOrdersTab, useReport } from '@/components/useReport';
import { exportCsv, exportPdf, exportXlsx } from '@/lib/export';
import { isoDate, MONTHS, plural, shortDate, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason } from '@/lib/spend';
import type { Item } from '@/lib/types';
import { applyFilter, byDarazOrder, deliveryOf, inPeriod, last12Months, orderCount, paidOf, PERIODS, periodLabel, priceOf, voucherOf, type Period, type Range } from '@/lib/report';

type Sort = 'new' | 'high';

export function App() {
  const { loading, items, leftOut, scan, lastScanAt, region } = useReport();
  const [period, setPeriod] = useState<Period>('all');
  const [custom, setCustom] = useState<Range>({ from: '', to: '' });
  const [sort, setSort] = useState<Sort>('new');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const ordersTab = useOrdersTab();

  const shown = useMemo(() => inPeriod(items, period, new Date(), custom), [items, period, custom]);
  // Excluded items (cancelled, refunded, on the way…) are in the report but
  // not the total. Shown in their place in Daraz's order when switched on.
  const [showExcluded, setShowExcluded] = useState(false);
  const leftShown = useMemo(() => inPeriod(leftOut, period, new Date(), custom), [leftOut, period, custom]);
  const rows = useMemo(() => {
    const pool = showExcluded ? [...items, ...leftOut].sort(byDarazOrder) : items;
    const r = applyFilter(pool, { period, custom, query });
    const cost = (x: Item) => (isCounted(x.status) ? x.paid : x.unitPrice * x.qty);
    return sort === 'high' ? r.slice().sort((a, b) => cost(b) - cost(a)) : r;
  }, [items, leftOut, showExcluded, period, custom, query, sort]);
  const listRef = useRef<HTMLDivElement>(null);
  const showLeft = () => {
    setShowExcluded(true);
    listRef.current?.closest('.products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const months = useMemo(() => last12Months(items), [items]);

  if (loading) return <main className="panel" aria-busy="true" />;

  const running = scanRunning(scan);
  const rescan = () => send({ type: 'scan:start' });
  const canScan = ordersTab.onOrders && !running;
  const needOrders = ordersTab.ready && !ordersTab.onOrders && !running;
  const guide = needOrders && (
    <div className="guide">
      <span>Go to <strong>My Orders</strong> on Daraz to {items.length ? 'rescan' : 'scan'}.</span>
    </div>
  );
  const scannedText = lastScanAt ? `Scanned ${whenText(lastScanAt)}` : '';

  if (!items.length) {
    return (
      <main className="panel">
        <section className="empty">
          <StateIcon kind="empty" />
          <h1>No receipt yet</h1>
          <p>Sign in to Daraz, then scan your orders to see what you've really paid. Nothing leaves your browser.</p>
          <button className="btn btn-primary" onClick={rescan} disabled={!canScan}>{running ? 'Scanning…' : 'Scan my orders'}</button>
          {guide}
        </section>
      </main>
    );
  }

  const filter = { period, custom, query };
  const max = Math.max(1, ...months.map((m) => m.total));
  const shownMonths = new Set(shown.map((x) => x.placedAt.slice(0, 7)));
  const today = isoDate(new Date());

  return (
    <main className="panel">
      <header className="top">
        <span className="muted small grow">
          {region && <strong className="region">Daraz {region.name}</strong>}
          {region && scannedText ? ' · ' : ''}
          {scannedText}
        </span>
        <ExportMenu
          disabled={!rows.length}
          onCsv={() => exportCsv(rows, filter)}
          onXlsx={() => exportXlsx(rows, filter)}
          onPdf={() => exportPdf(filter)}
        />
        <button className="btn btn-primary btn-sm" onClick={rescan} disabled={!canScan} title={canScan ? 'Reads every order again and replaces this report when done' : 'Go to My Orders on Daraz to rescan'}>{running ? 'Scanning…' : 'Rescan'}</button>
      </header>
      {guide && <div className="guide-wrap">{guide}</div>}

      <div role="group" aria-label="Period" className="periods">
        {PERIODS.map(({ id, label }) => (
          <button key={id} aria-pressed={period === id} className={period === id ? 'on' : ''} onClick={() => { setPeriod(id); setOpen(null); }}>{label}</button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="range">
          <label>
            <span>From</span>
            <input type="date" value={custom.from} max={custom.to || today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          </label>
          <label>
            <span>To</span>
            <input type="date" value={custom.to} min={custom.from || undefined} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </label>
        </div>
      )}

      <section className="summary" aria-label="Summary">
        <div className="between"><span className="muted small">{periodLabel(period, custom)}</span><span className="muted small">{plural(shown.length, 'item')} in {plural(orderCount(shown), 'order')}</span></div>
        <div className="num big">{rs(paidOf(shown))}</div>
        <div className="split">
          <div><div className="label">At checkout</div><div className="val">{rs(priceOf(shown))}</div></div>
          <div><div className="label">Delivery</div><div className="val">+ {rs(deliveryOf(shown))}</div></div>
          <div className="green"><div className="label">Vouchers</div><div className="val">− {rs(voucherOf(shown))}</div></div>
        </div>
        {leftShown.length > 0 && (
          <button className="nc-link" onClick={showLeft}>
            {plural(leftShown.length, 'item')} not in this total <span aria-hidden="true">·</span> <span className="u">{showExcluded ? 'Shown below' : 'Show'}</span>
          </button>
        )}
        <div className="month-bars" role="img" aria-label={'Last 12 months: ' + months.map((m) => `${m.name} ${rs(m.total)}`).join(', ')}>
          {months.map((m) => {
            const lit = shownMonths.has(m.start.slice(0, 7));
            return (
              <div key={m.start} title={`${MONTHS[m.m]} ${m.y}: ${rs(m.total)}`}>
                <div style={{ height: Math.max(3, Math.round((m.total / max) * 50)), background: lit ? 'var(--orange)' : 'var(--bar-off)' }} />
                <span>{m.name[0]}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="products" aria-label="Products">
      <div className="list-head">
        <h2>Products</h2>
        <div role="group" aria-label="Sort products" className="seg">
          {([['new', 'Newest'], ['high', 'Highest']] as [Sort, string][]).map(([id, label]) => (
            <button key={id} aria-pressed={sort === id} className={sort === id ? 'on' : ''} onClick={() => setSort(id)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="search-row">
        <label className="search">
          <span className="visually-hidden">Search products</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products" />
        </label>
        {leftShown.length > 0 && (
          <label className="excl-switch" title="Cancelled, refunded, unpaid or still on the way: in the report, not in the total">
            <span>Excluded <span className="muted">({leftShown.length})</span></span>
            <input type="checkbox" role="switch" aria-label={`Show ${leftShown.length} excluded items`} checked={showExcluded} onChange={(e) => setShowExcluded(e.target.checked)} />
            <span className="track" aria-hidden="true"><span className="knob" /></span>
          </label>
        )}
      </div>

      <div className="list" tabIndex={0} aria-label="Product list" ref={listRef}>
        {rows.map((x) => {
          if (!isCounted(x.status)) {
          const isOpen = open === x.id;
          const reason = leftOutReason(x.status);
          return (
            <div key={x.id} className="row left">
              <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.id)}>
                {x.imageUrl ? <img src={x.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="thumb-empty" aria-hidden="true" />}
                <span className="grow">
                  <span className="name" title={x.name}>{x.name}</span>
                  <span className="muted xs">{shortDate(x.placedAt)} · <span className="nc-reason">{reason}</span></span>
                </span>
                <span className="muted nowrap">{rs(x.unitPrice * x.qty)}</span>
              </button>
              {isOpen && (
                <div className="detail">
                  <div>{WHY[reason] ?? 'Not in your total.'}</div>
                  {x.variant && <div className="muted">{x.variant}</div>}
                  <div className="order-line muted">Order {x.orderNo}</div>
                </div>
              )}
            </div>
          );
          }
          const isOpen = open === x.id;
          const others = shown.filter((y) => y.orderNo === x.orderNo).length - 1;
          return (
            <div key={x.id} className="row">
              <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.id)}>
                {x.imageUrl ? <img src={x.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="thumb-empty" aria-hidden="true" />}
                <span className="grow">
                  <span className="name" title={x.name}>{x.name}</span>
                  <span className="muted xs">{shortDate(x.placedAt)}{x.qty > 1 ? ` · ${x.qty} pcs` : ''}</span>
                </span>
                <strong>{rs(x.paid)}</strong>
              </button>
              {isOpen && (
                <div className="detail">
                  {x.variant && <div className="muted">{x.variant}</div>}
                  <div className="between"><span>Item price{x.qty > 1 ? ` (${x.qty} × ${rs(x.unitPrice)})` : ''}</span><span>{rs(x.unitPrice * x.qty)}</span></div>
                  <div className="between"><span>{others ? 'Share of delivery' : 'Delivery'}</span><span>+ {rs(x.deliveryShare)}</span></div>
                  <div className="between green"><span>{others ? 'Share of voucher' : 'Voucher'}</span><span>− {rs(x.voucherShare)}</span></div>
                  {x.refund ? <div className="between green"><span>Partial refund</span><span>− {rs(x.refund)}</span></div> : null}
                  <div className="order-line muted">
                    Order {x.orderNo}{others ? `, with ${plural(others, 'other item')}` : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!rows.length && <p className="none">No products match. Try another name or period.</p>}
      </div>
      </section>
      <footer className="foot">
        <span className="grow">{scannedText ? scannedText + '. ' : ''}Only completed purchases are counted.</span>
        <button className="link-btn" onClick={() => void openPrivacy()}>How it works &amp; privacy</button>
        <ClearReport />
      </footer>
    </main>
  );
}

/** Why a product isn't in the total, in a sentence. */
const WHY: Record<string, string> = {
  Refunded: 'Refunded, so it isn\'t money you spent.',
  Returned: 'You sent this back.',
  'Refund in progress': 'A return or refund is in progress. It\'s checked again on your next scan.',
  Cancelled: 'This order was cancelled.',
  'Cancellation pending': 'A cancellation is in progress. It\'s checked again on your next scan.',
  'Delivery failed': 'This never reached you.',
  Unpaid: 'Not paid for yet.',
  'Not delivered yet': 'Still on the way. It\'s added once delivered and you scan again.',
  'No status found': 'No status was found on this order\'s page, so it\'s left out to be safe.'
};

/** Deletes every scanned order from this browser, after an in-panel confirmation. */
function ClearReport() {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking) {
    return <button className="link-btn" onClick={() => setAsking(true)}>Clear report</button>;
  }
  return (
    <div className="confirm" role="alertdialog" aria-label="Clear report">
      <p>Delete all scanned orders from this browser? Daraz isn't affected. You can scan again any time.</p>
      <div className="confirm-actions">
        <button className="btn btn-danger" disabled={busy} onClick={async () => {
          setBusy(true);
          await chrome.runtime.sendMessage({ type: 'data:clear' });
          setBusy(false);
          setAsking(false);
        }}>{busy ? 'Clearing…' : 'Delete report'}</button>
        <button className="btn btn-secondary" onClick={() => setAsking(false)} autoFocus>Cancel</button>
      </div>
    </div>
  );
}

function ExportMenu({ disabled, onCsv, onXlsx, onPdf }: { disabled: boolean; onCsv: () => void; onXlsx: () => void; onPdf: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pick = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  return (
    <div className="menu-wrap" ref={ref}>
      <button className="icon-btn" aria-label="Export" title="Export" aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        <DownloadIcon />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label="Export as">
          <button role="menuitem" onClick={pick(onCsv)}><strong>CSV</strong><span>Any spreadsheet app</span></button>
          <button role="menuitem" onClick={pick(onXlsx)}><strong>Excel</strong><span>.xlsx with totals</span></button>
          <button role="menuitem" onClick={pick(onPdf)}><strong>PDF</strong><span>Printable report</span></button>
        </div>
      )}
    </div>
  );
}
