import { useMemo, useRef, useState } from 'react';
import { ConfirmBox } from '@/components/ConfirmBox';
import { Icon, RegionName } from '@/components/Icon';
import { Menu } from '@/components/Menu';
import { PausedScan } from '@/components/PausedScan';
import { deleteReport, useReport, useScanActions } from '@/components/useReport';
import { exportCsv, exportPdf, exportXlsx } from '@/lib/export';
import { dateOf, plural, whenText } from '@/lib/format';
import { applyFilter, inPeriod, type Period, type Range } from '@/lib/report';
import { isCounted } from '@/lib/spend';
import type { Item, Report } from '@/lib/types';
import { Footer } from './Footer';
import { History } from './History';
import { Products, type ListView, type Sort } from './Products';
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
  // not the total; listed on their own under "Not counted".
  const [pickedView, setView] = useState<ListView>('counted');
  const listRef = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => inPeriod(items, period, new Date(), custom), [items, period, custom]);
  const excludedShown = useMemo(() => inPeriod(leftOut, period, new Date(), custom), [leftOut, period, custom]);
  // With nothing left out in this period, "Not counted" has nothing to show.
  const view: ListView = pickedView === 'excluded' && !excludedShown.length ? 'counted' : pickedView;
  const rows = useMemo(() => {
    const pool = view === 'counted' ? items : leftOut;
    const filtered = applyFilter(pool, { period, custom, query });
    const cost = (x: Item) => (isCounted(x.status) ? x.paid : x.unitPrice * x.qty);
    return sort === 'high' ? filtered.slice().sort((a, b) => cost(b) - cost(a)) : filtered;
  }, [items, leftOut, view, period, custom, query, sort]);

  if (loading) return <main className="panel" aria-busy="true" />;

  const pausedCard = scanner.paused && !scanner.running && (
    <div className="paused-wrap">
      <PausedScan paused={scanner.paused} onContinue={() => void scanner.start('resume')} onDiscard={scanner.discard} />
    </div>
  );

  const isLatest = !report || report.id === reports[0]?.id;
  const guide = scanner.needOrdersPage && (
    <div className="guide">
      <span>
        Go to <strong>My Orders</strong> on Daraz to {report ? 'check for new orders' : 'scan'}.
      </span>
    </div>
  );

  if (showHistory && reports.length) {
    return (
      <History
        reports={reports}
        viewing={report?.id ?? null}
        canFullScan={scanner.canScan}
        scanRunning={scanner.running}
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
        {pausedCard}
        <section className="empty">
          <Icon name="state-empty" size={56} />
          <h1>No receipt yet</h1>
          <p>Sign in to Daraz, then scan your orders to see what you've really paid. Nothing leaves your browser.</p>
          {scanner.running ? (
            <button className="btn btn-primary" onClick={() => void scanner.show()}>
              Show scan
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => scanner.start('full')} disabled={!scanner.canScan}>
              Scan my orders
            </button>
          )}
          {guide}
        </section>
      </main>
    );
  }

  const filter = { period, custom, query, reportId: report.id };
  // Exports are the report: counted products for the period and search, like
  // the PDF, whichever list (Counted / Not counted) is on screen.
  const exportRows = applyFilter(items, filter).slice().sort((a, b) => (sort === 'high' ? b.paid - a.paid : 0));
  const showExcludedInList = () => {
    setView('excluded');
    listRef.current?.closest('.products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="panel">
      <header className="top">
        <div className="grow head-info">
          {region && (
            <strong className="region">
              <RegionName region={region} />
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
        <Menu label="More" title="All my reports, delete" icon={<Icon name="more" size={20} />}>
          {(pick) => (
            <>
              <MenuItem title="All my reports" onClick={pick(() => setShowHistory(true))} />
              {!scanner.running && <MenuItem title="Delete this report" danger onClick={pick(() => setConfirmDelete(true))} />}
            </>
          )}
        </Menu>
        {isLatest && (
          scanner.running ? (
            <button className="btn btn-secondary btn-sm" onClick={() => void scanner.show()} title="A scan is running in another tab. Go to it.">
              Show scan
            </button>
          ) : (
            <button
              className={scanner.paused ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
              onClick={() => scanner.start(scanner.canUpdate ? 'update' : 'full')}
              disabled={!scanner.canScan}
              title={!scanner.canScan ? 'Go to My Orders on Daraz first' : scanner.canUpdate ? 'Reads only new orders and ones that could still change, like an order on the way' : 'Scans this Daraz country into a new report'}
            >
              {scanner.canUpdate ? 'Check new orders' : 'Scan'}
            </button>
          )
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
      {pausedCard}

      <PeriodPicker period={period} custom={custom} onPeriod={setPeriod} onCustom={setCustom} />
      <Summary
        period={period}
        custom={custom}
        shown={shown}
        all={items}
        excludedCount={excludedShown.length}
        onShowExcluded={showExcludedInList}
        onPickMonth={(m) => {
          setPeriod('custom');
          setCustom({ from: m.start, to: m.end });
        }}
      />
      <Products
        rows={rows}
        periodItems={shown}
        sort={sort}
        onSort={setSort}
        query={query}
        onQuery={setQuery}
        countedCount={shown.length}
        excludedCount={excludedShown.length}
        view={view}
        onView={setView}
        exportMenu={
          <Menu label="Export" title="Export the counted products for this period" icon={<Icon name="export" size={18} />} disabled={!exportRows.length} compact>
            {(pick) => (
              <>
                <MenuItem title="CSV" hint="Any spreadsheet app" onClick={pick(() => exportCsv(exportRows, filter))} />
                <MenuItem title="Excel" hint=".xlsx with totals" onClick={pick(() => exportXlsx(exportRows, filter))} />
                <MenuItem title="PDF" hint="Printable report" onClick={pick(() => exportPdf(filter))} />
              </>
            )}
          </Menu>
        }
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
