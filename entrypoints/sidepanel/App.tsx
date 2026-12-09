import { useEffect, useMemo, useRef, useState } from 'react';
import { DownloadIcon, StateIcon } from '@/components/icons';
import { deleteAllReports, deleteReport, openPrivacy, scanRunning, send, useOrdersTab, useReport } from '@/components/useReport';
import { SOURCE_CODE_URL } from '@/lib/config';
import { exportCsv, exportPdf, exportXlsx } from '@/lib/export';
import { isoDate, MONTHS, plural, shortDate, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason } from '@/lib/spend';
import type { Item, Report, ScanMode } from '@/lib/types';
import { DEFAULT_REGION, regionById, regionOfUrl } from '@/lib/regions';
import { applyFilter, byDarazOrder, deliveryOf, inPeriod, last12Months, orderCount, paidOf, PERIODS, periodLabel, priceOf, voucherOf, type Period, type Range } from '@/lib/report';

type Sort = 'new' | 'high';

export function App() {
  // null = the latest report; an id = one opened from History.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { loading, report, reports, items, leftOut, scan, lastScanAt, region } = useReport(selectedId);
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
  const scanNow = (mode: ScanMode) => send({ type: 'scan:start', mode });
  const canScan = ordersTab.onOrders && !running;
  const isLatest = !report || report.id === reports[0]?.id;
  // Update needs the latest report to be from the same Daraz country as this tab.
  const tabRegion = regionOfUrl(ordersTab.tab?.url);
  const canUpdate = !!reports[0] && !!tabRegion && reports[0].region === tabRegion.id;
  const needOrders = ordersTab.ready && !ordersTab.onOrders && !running;
  const guide = needOrders && (
    <div className="guide">
      <span>Go to <strong>My Orders</strong> on Daraz to {report ? 'update' : 'scan'}.</span>
    </div>
  );
  const scannedText = !report
    ? ''
    : !isLatest
      ? `Past report, scanned ${shortDate(isoDate(new Date(report.createdAt)))}`
      : report.updates
        ? `Updated ${whenText(report.updatedAt)}`
        : `Scanned ${whenText(lastScanAt ?? report.createdAt)}`;

  if (showHistory && reports.length) {
    return (
      <History
        reports={reports}
        viewing={report?.id ?? null}
        canFullScan={canScan}
        onView={(id) => {
          setSelectedId(id === reports[0].id ? null : id);
          setShowHistory(false);
        }}
        onBack={() => setShowHistory(false)}
        onFullScan={() => scanNow('full')}
      />
    );
  }

  if (!report) {
    return (
      <main className="panel">
        <section className="empty">
          <StateIcon kind="empty" />
          <h1>No receipt yet</h1>
          <p>Sign in to Daraz, then scan your orders to see what you've really paid. Nothing leaves your browser.</p>
          <button className="btn btn-primary" onClick={() => scanNow('full')} disabled={!canScan}>{running ? 'Scanning…' : 'Scan my orders'}</button>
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
        <div className="grow head-info">
          {region && <strong className="region">Daraz {region.name}</strong>}
          <span className="muted xs">
            {scannedText}
            {reports.length > 1 && (
              <>
                {' · '}
                <button className="text-link" onClick={() => setShowHistory(true)}>
                  {plural(reports.length - 1, 'past report')}
                </button>
              </>
            )}
          </span>
        </div>
        <Menu label="Export" title="Export" icon={<DownloadIcon />} disabled={!rows.length}>
          {(pick) => (
            <>
              <button role="menuitem" onClick={pick(() => exportCsv(rows, filter))}><strong>CSV</strong><span>Any spreadsheet app</span></button>
              <button role="menuitem" onClick={pick(() => exportXlsx(rows, filter))}><strong>Excel</strong><span>.xlsx with totals</span></button>
              <button role="menuitem" onClick={pick(() => exportPdf({ ...filter, reportId: report.id }))}><strong>PDF</strong><span>Printable report</span></button>
            </>
          )}
        </Menu>
        <Menu label="More" title="History, delete" icon={<MoreIcon />}>
          {(pick) => (
            <>
              <button role="menuitem" onClick={pick(() => setShowHistory(true))}><strong>All my reports</strong></button>
              <button role="menuitem" className="danger" onClick={pick(() => setConfirmDelete(true))}><strong>Delete this report</strong></button>
            </>
          )}
        </Menu>
        {isLatest ? (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => scanNow(canUpdate ? 'update' : 'full')}
            disabled={!canScan}
            title={!canScan ? 'Go to My Orders on Daraz to update' : canUpdate ? 'Reads only new orders and ones that could still change' : 'Scans this Daraz country into a new report'}
          >
            {running ? 'Scanning…' : canUpdate ? 'Update' : 'Scan'}
          </button>
        ) : null}
      </header>
      {!isLatest && (
        <div className="past-banner">
          You're looking at a past report from {shortDate(isoDate(new Date(report.createdAt)))}.{' '}
          <button className="link-btn" onClick={() => setSelectedId(null)}>Back to latest</button>
        </div>
      )}
      {confirmDelete && (
        <DeleteReport
          id={report.id}
          onDone={(deleted) => {
            setConfirmDelete(false);
            if (deleted) setSelectedId(null);
          }}
        />
      )}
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
        <p className="total-note">
          Only completed purchases count.
          {leftShown.length > 0 && (
            <>
              {' '}
              <button className="text-link" onClick={showLeft}>
                {plural(leftShown.length, 'item')} not in this total
              </button>
            </>
          )}
        </p>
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
        <button className="link-btn" onClick={() => void openPrivacy()}>How it works &amp; privacy</button>
        <span className="muted" aria-hidden="true">·</span>
        <a className="link-btn" href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">Source code on GitHub</a>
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
/** Confirms deleting the report being viewed. Shown under the header. */
function DeleteReport({ id, onDone }: { id: string; onDone: (deleted: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="confirm top-confirm" role="alertdialog" aria-label="Delete this report">
      <p>Delete this report from this browser? Daraz isn't affected, and your other reports stay.</p>
      <div className="confirm-actions">
        <button
          className="btn btn-danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await deleteReport(id);
            onDone(true);
          }}
        >
          {busy ? 'Deleting…' : 'Delete'}
        </button>
        <button className="btn btn-secondary" onClick={() => onDone(false)} autoFocus>Cancel</button>
      </div>
    </div>
  );
}

/**
 * Every report, newest first. The latest is what Update refreshes; older ones
 * are earlier full scans, kept until deleted.
 */
function History({
  reports,
  viewing,
  canFullScan,
  onView,
  onBack,
  onFullScan
}: {
  reports: Report[];
  viewing: string | null;
  canFullScan: boolean;
  onView: (id: string) => void;
  onBack: () => void;
  onFullScan: () => void;
}) {
  const [confirm, setConfirm] = useState<string | 'all' | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    await fn();
    setBusy(false);
    setConfirm(null);
  };
  return (
    <main className="panel history">
      <header className="top">
        <button className="link-btn" onClick={onBack}>← Back</button>
        <h1 className="grow">All my reports</h1>
      </header>
      <p className="muted small history-note">
        Update keeps your latest report current. A full rescan starts a new report, and the one before it is kept here.
      </p>
      <ul className="history-list">
        {reports.map((r, i) => {
          const region = regionById(r.region);
          return (
            <li key={r.id} className={r.id === viewing ? 'card on' : 'card'}>
              <div className="between">
                <strong>{shortDate(isoDate(new Date(r.createdAt)))}</strong>
                {i === 0 ? <span className="tag">Latest</span> : null}
              </div>
              <div className="muted small">
                Daraz {region?.name ?? r.region} · {plural(r.orderCount, 'order')}
                {r.updates ? ` · updated ${whenText(r.updatedAt)}` : ''}
              </div>
              <div className="num history-total">{rsIn(r)}</div>
              {confirm === r.id ? (
                <div className="confirm-actions">
                  <button className="btn btn-danger" disabled={busy} onClick={() => run(() => deleteReport(r.id))}>{busy ? 'Deleting…' : 'Delete'}</button>
                  <button className="btn btn-secondary" onClick={() => setConfirm(null)} autoFocus>Cancel</button>
                </div>
              ) : (
                <div className="history-actions">
                  <button className="btn btn-secondary btn-sm" onClick={() => onView(r.id)}>{r.id === viewing ? 'Viewing' : 'View'}</button>
                  <button className="link-btn" onClick={() => setConfirm(r.id)}>Delete</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <section className="history-foot">
        <button className="btn btn-secondary" onClick={onFullScan} disabled={!canFullScan} title={canFullScan ? '' : 'Go to My Orders on Daraz first'}>
          Start a full rescan
        </button>
        <p className="muted xs">Reads every order again into a new report. Use it if something looks off.</p>
        {confirm === 'all' ? (
          <div className="confirm">
            <p>Delete all {plural(reports.length, 'report')} from this browser? Daraz isn't affected.</p>
            <div className="confirm-actions">
              <button className="btn btn-danger" disabled={busy} onClick={() => run(deleteAllReports)}>{busy ? 'Deleting…' : 'Delete all'}</button>
              <button className="btn btn-secondary" onClick={() => setConfirm(null)} autoFocus>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="link-btn danger" onClick={() => setConfirm('all')}>Delete all reports</button>
        )}
      </section>
    </main>
  );
}

/** A report's total in its own country's currency. */
function rsIn(r: Report): string {
  const c = (regionById(r.region) ?? DEFAULT_REGION).currency;
  return `${c.symbol} ${Math.round(r.totalPaid / 100).toLocaleString(c.locale)}`;
}

/** An icon button that opens a small menu. Closes on outside click or Escape. */
function Menu({
  label,
  title,
  icon,
  disabled = false,
  children
}: {
  label: string;
  title: string;
  icon: React.ReactNode;
  disabled?: boolean;
  children: (pick: (fn: () => void) => () => void) => React.ReactNode;
}) {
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
      <button className="icon-btn" aria-label={label} title={title} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        {icon}
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={label}>
          {children(pick)}
        </div>
      )}
    </div>
  );
}

function MoreIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="#16171C">
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}
