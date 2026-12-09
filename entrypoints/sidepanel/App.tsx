import { useMemo, useRef, useState } from 'react';
import { ConfirmBox } from '@/components/ConfirmBox';
import { Flag, Icon } from '@/components/Icon';
import { Menu } from '@/components/Menu';
import { deleteReport, useReport, useScanActions } from '@/components/useReport';
import { exportCsv, exportPdf, exportXlsx } from '@/lib/export';
import { dateOf, plural, whenText } from '@/lib/format';
import { applyFilter, byDarazOrder, inPeriod, type Period, type Range } from '@/lib/report';
import { isCounted } from '@/lib/spend';
import type { Item, Report } from '@/lib/types';
import { Footer } from './Footer';
import { History } from './History';
import { Products, type Sort } from './Products';
import { PeriodPicker, Summary } from './Summary';

export function App() {
  // null = the latest report; an id = one opened from "All my reports".
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { loading, report, reports, items, leftOut, scan, region } = useReport(selectedId);
  const scanner = useScanActions(reports[0] ?? null, scan);

  const [period, setPeriod] = useState<Period>('all');
  const [custom, setCustom] = useState<Range>({ from: '', to: '' });
  const [sort, setSort] = useState<Sort>('new');
  const [query, setQuery] = useState('');
  // Excluded items (cancelled, refunded, on the way…) are in the report but
  // not the total; shown in their place in Daraz's order when switched on.
  const [showExcluded, setShowExcluded] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => inPeriod(items, period, new Date(), custom), [items, period, custom]);
  const excludedShown = useMemo(() => inPeriod(leftOut, period, new Date(), custom), [leftOut, period, custom]);
  const rows = useMemo(() => {
    const pool = showExcluded ? [...items, ...leftOut].sort(byDarazOrder) : items;
    const filtered = applyFilter(pool, { period, custom, query });
    const cost = (x: Item) => (isCounted(x.status) ? x.paid : x.unitPrice * x.qty);
    return sort === 'high' ? filtered.slice().sort((a, b) => cost(b) - cost(a)) : filtered;
  }, [items, leftOut, showExcluded, period, custom, query, sort]);

  if (loading) return <main className="panel" aria-busy="true" />;

  const isLatest = !report || report.id === reports[0]?.id;
  const guide = scanner.needOrdersPage && (
    <div className="guide">
      <span>
        Go to <strong>My Orders</strong> on Daraz to {report ? 'update' : 'scan'}.
      </span>
    </div>
  );

  if (showHistory && reports.length) {
    return (
      <History
        reports={reports}
        viewing={report?.id ?? null}
        canFullScan={scanner.canScan}
        onView={(id) => {
          setSelectedId(id === reports[0].id ? null : id);
          setShowHistory(false);
        }}
        onBack={() => setShowHistory(false)}
        onFullScan={() => scanner.start('full')}
      />
    );
  }

  if (!report) {
    return (
      <main className="panel">
        <section className="empty">
          <Icon name="state-empty" size={56} />
          <h1>No receipt yet</h1>
          <p>Sign in to Daraz, then scan your orders to see what you've really paid. Nothing leaves your browser.</p>
          <button className="btn btn-primary" onClick={() => scanner.start('full')} disabled={!scanner.canScan}>
            {scanner.running ? 'Scanning…' : 'Scan my orders'}
          </button>
          {guide}
        </section>
      </main>
    );
  }

  const filter = { period, custom, query, reportId: report.id };
  const showExcludedInList = () => {
    setShowExcluded(true);
    listRef.current?.closest('.products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="panel">
      <header className="top">
        <div className="grow head-info">
          {region && (
            <strong className="region">
              <Flag region={region} />
              Daraz {region.name}
            </strong>
          )}
          <span className="muted xs">
            {scannedLine(report, isLatest)}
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
        <Menu label="Export" title="Export" icon={<Icon name="download" size={20} />} disabled={!rows.length}>
          {(pick) => (
            <>
              <MenuItem title="CSV" hint="Any spreadsheet app" onClick={pick(() => exportCsv(rows, filter))} />
              <MenuItem title="Excel" hint=".xlsx with totals" onClick={pick(() => exportXlsx(rows, filter))} />
              <MenuItem title="PDF" hint="Printable report" onClick={pick(() => exportPdf(filter))} />
            </>
          )}
        </Menu>
        <Menu label="More" title="All my reports, delete" icon={<Icon name="more" size={20} />}>
          {(pick) => (
            <>
              <MenuItem title="All my reports" onClick={pick(() => setShowHistory(true))} />
              <MenuItem title="Delete this report" danger onClick={pick(() => setConfirmDelete(true))} />
            </>
          )}
        </Menu>
        {isLatest && (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => scanner.start(scanner.canUpdate ? 'update' : 'full')}
            disabled={!scanner.canScan}
            title={!scanner.canScan ? 'Go to My Orders on Daraz to update' : scanner.canUpdate ? 'Reads only new orders and ones that could still change' : 'Scans this Daraz country into a new report'}
          >
            {scanner.running ? 'Scanning…' : scanner.canUpdate ? 'Update' : 'Scan'}
          </button>
        )}
      </header>

      {!isLatest && (
        <div className="past-banner">
          You're looking at a past report from {dateOf(report.createdAt)}.{' '}
          <button className="link-btn" onClick={() => setSelectedId(null)}>
            Back to latest
          </button>
        </div>
      )}
      {confirmDelete && (
        <ConfirmBox
          className="top-confirm"
          message="Delete this report from this browser? Daraz isn't affected, and your other reports stay."
          confirmLabel="Delete"
          busyLabel="Deleting…"
          onConfirm={async () => {
            await deleteReport(report.id);
            setConfirmDelete(false);
            setSelectedId(null);
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
      {guide && <div className="guide-wrap">{guide}</div>}

      <PeriodPicker period={period} custom={custom} onPeriod={setPeriod} onCustom={setCustom} />
      <Summary period={period} custom={custom} shown={shown} all={items} excludedCount={excludedShown.length} onShowExcluded={showExcludedInList} />
      <Products
        rows={rows}
        periodItems={shown}
        sort={sort}
        onSort={setSort}
        query={query}
        onQuery={setQuery}
        excludedCount={excludedShown.length}
        showExcluded={showExcluded}
        onShowExcluded={setShowExcluded}
        listRef={listRef}
      />
      <Footer />
    </main>
  );
}

/** "Scanned today at 2:58 am", "Updated yesterday at…", or "Past report, scanned 2 Nov 2026". */
function scannedLine(report: Report, isLatest: boolean): string {
  if (!isLatest) return `Past report, scanned ${dateOf(report.createdAt)}`;
  return report.updates ? `Updated ${whenText(report.updatedAt)}` : `Scanned ${whenText(report.createdAt)}`;
}

function MenuItem({ title, hint, danger, onClick }: { title: string; hint?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button role="menuitem" className={danger ? 'danger' : undefined} onClick={onClick}>
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
    </button>
  );
}
