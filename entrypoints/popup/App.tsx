import { useState, type ReactNode } from 'react';
import { Brand, Icon, RegionName } from '@/components/Icon';
import { MonthBars } from '@/components/MonthBars';
import { openReportPanel } from '@/lib/browser';
import { PausedScan } from '@/components/PausedScan';
import { openPrivacy, useHostAccess, useReport, useScanActions } from '@/components/useReport';
import { capitalize, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { countText, last12Months, paidOf } from '@/lib/report';
import type { ScanStart } from '@/lib/types';

export function App() {
  const { loading, report, items, scan, lastScanAt, region } = useReport();
  const scanner = useScanActions(report, scan);
  const access = useHostAccess();
  const [note, setNote] = useState('');

  if (loading) return <main className="popup" aria-busy="true" />;

  const start = async (mode: ScanStart) => {
    const res = await scanner.start(mode).catch(() => null);
    if (res && !res.ok) {
      setNote(res.reason === 'running-elsewhere' ? 'A scan is already running in another tab. Use Show scan to go to it.' : 'Open My Orders on Daraz first.');
      return;
    }
    window.close();
  };
  const showScan = async () => {
    await scanner.show();
    window.close();
  };
  const openReport = async () => {
    try {
      // First thing in the click: Firefox opens its sidebar only from a click.
      await openReportPanel();
      window.close();
    } catch {
      setNote('Click the extension icon to see your report.');
    }
  };
  // The report's country, or before a first scan the Daraz tab's.
  const place = region ?? scanner.tabRegion;

  /** What the line under the scan button says: news first, else how to scan, else what it does. */
  const hint = (idle: ReactNode) => {
    if (note) return <p className="hint" id="scan-hint" role="status">{note}</p>;
    if (!access.granted) {
      // Firefox lets people switch off site access; without it a scan can't run.
      return (
        <div className="guide" id="scan-hint">
          <span>The extension needs access to Daraz's order pages to read your orders.</span>
          <button className="btn btn-secondary access-btn" onClick={() => void access.request()}>
            Allow access
          </button>
        </div>
      );
    }
    if (scanner.running) return <p className="hint" id="scan-hint" role="status">A scan is running in your Daraz tab.</p>;
    if (scanner.needOrdersPage) {
      return (
        <div className="guide" id="scan-hint">
          <span>
            Go to <strong>My Orders</strong> on Daraz, then open this again to scan.
          </span>
        </div>
      );
    }
    return <p className="hint" id="scan-hint">{idle}</p>;
  };

  const actions = (label: string, mode: ScanStart) => (
    <>
      <button className="btn btn-primary push" onClick={openReport}>
        Open full report
      </button>
      {scanner.running ? (
        // A scan really is running (its tab is sending a heartbeat): offer a way to it, not a dead "Scanning…".
        <button className="btn btn-secondary" onClick={showScan} aria-describedby="scan-hint">
          Show scan
        </button>
      ) : (
        <button className="btn btn-secondary" onClick={() => start(mode)} disabled={!scanner.canScan || !access.granted} aria-describedby="scan-hint">
          {label}
        </button>
      )}
    </>
  );

  const pausedCard = scanner.paused && !scanner.running && (
    <PausedScan paused={scanner.paused} onContinue={() => void start('resume')} onDiscard={scanner.discard} />
  );

  const privacy = (
    <button
      className="privacy-link"
      onClick={() => {
        void openPrivacy();
        window.close();
      }}
    >
      How it works &amp; privacy
    </button>
  );

  if (!report) {
    return (
      <main className="popup">
        <Brand />
        <div className="hero">
          <Icon name="mark-hero" size={120} />
        </div>
        <h1 className="title">See what you've really spent on Daraz</h1>
        <p className="lead">Reads each order's details, including delivery fees and vouchers. Everything stays in your browser.</p>
        {pausedCard}
        {actions('Scan my orders', 'full')}
        {hint(
          scanner.tabRegion ? (
            <span>
              Ready to scan your <RegionName region={scanner.tabRegion} /> orders.
            </span>
          ) : (
            'Reads every order on this page and the ones after it.'
          )
        )}
        {privacy}
      </main>
    );
  }

  const months = last12Months(items);

  return (
    <main className="popup">
      <Brand />
      {pausedCard}
      <section className="card" aria-label="Spending summary">
        <div className="muted small place">
          Spent on {place ? <RegionName region={place} /> : 'Daraz'}
        </div>
        <div className="num total">{rs(paidOf(items))}</div>
        <div className="muted small">{countText(items)}</div>
        <div className="bars">
          <MonthBars months={months} tone={(m) => (m.current ? 'lit' : 'soft')} />
        </div>
      </section>
      <div className="row divided">
        <span>This month</span>
        <strong>{rs(months[11].total)}</strong>
      </div>
      <div className="row">
        <span>Last scan</span>
        <span className="text-2">{lastScanAt ? capitalize(whenText(lastScanAt)) : '–'}</span>
      </div>
      {actions(scanner.canUpdate ? 'Check new orders' : 'Scan my orders', scanner.canUpdate ? 'update' : 'full')}
      {scanner.canUpdate && scanner.canScan && !note
        ? hint(
            <>
              Reads only new orders and ones that could still change.{' '}
              <button className="text-link" onClick={() => start('full')} title="Reads every order again into a new report. This one is kept in All my reports.">
                Full rescan
              </button>
            </>
          )
        : hint(
            scanner.tabRegion && !scanner.canUpdate ? (
              <>
                Scans your <RegionName region={scanner.tabRegion} /> orders into a new report.
              </>
            ) : (
              'Reads every order on this page and the ones after it.'
            )
          )}
      {privacy}
    </main>
  );
}
