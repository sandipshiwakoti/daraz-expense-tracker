import { useState, type ReactNode } from 'react';
import { Brand, Flag, Icon } from '@/components/Icon';
import { openPrivacy, useReport, useScanActions } from '@/components/useReport';
import { capitalize, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { countText, last12Months, paidOf } from '@/lib/report';
import type { ScanMode } from '@/lib/types';

export function App() {
  const { loading, report, items, scan, lastScanAt, region } = useReport();
  const scanner = useScanActions(report, scan);
  const [note, setNote] = useState('');

  if (loading) return <main className="popup" aria-busy="true" />;

  const start = async (mode: ScanMode) => {
    await scanner.start(mode);
    window.close();
  };
  const openReport = async () => {
    try {
      const win = await chrome.windows.getCurrent();
      await chrome.sidePanel.open({ windowId: win.id! });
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

  const actions = (label: string, mode: ScanMode) => (
    <>
      <button className="btn btn-primary push" onClick={openReport}>
        Open full report
      </button>
      <button className="btn btn-secondary" onClick={() => start(mode)} disabled={!scanner.canScan} aria-describedby="scan-hint">
        {scanner.running ? 'Scanning…' : label}
      </button>
    </>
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
        {actions('Scan my orders', 'full')}
        {hint(
          scanner.tabRegion ? (
            <span className="place">
              <Flag region={scanner.tabRegion} />
              Ready to scan your Daraz {scanner.tabRegion.name} orders.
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
  const max = Math.max(1, ...months.map((m) => m.total));

  return (
    <main className="popup">
      <Brand />
      <section className="card" aria-label="Spending summary">
        <div className="muted small place">
          {place && <Flag region={place} />}
          Spent on Daraz{place ? ` ${place.name}` : ''}
        </div>
        <div className="num total">{rs(paidOf(items))}</div>
        <div className="muted small">{countText(items)}</div>
        <div className="bars" role="img" aria-label={'Last 12 months: ' + months.map((m) => `${m.name} ${rs(m.total)}`).join(', ')}>
          {months.map((m) => (
            <div key={m.start} title={`${m.name}: ${rs(m.total)}`} className={m.current ? 'bar now' : 'bar'} style={{ height: Math.max(2, Math.round((m.total / max) * 44)) }} />
          ))}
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
      {actions(scanner.canUpdate ? 'Update report' : 'Scan my orders', scanner.canUpdate ? 'update' : 'full')}
      {scanner.canUpdate && scanner.canScan && !note
        ? hint(
            <>
              Reads only new orders and ones that could still change.{' '}
              <button className="text-link" onClick={() => start('full')} title="Reads every order again into a new report. This one is kept in All my reports.">
                Full rescan
              </button>
            </>
          )
        : hint(scanner.tabRegion && !scanner.canUpdate ? `Scans your Daraz ${scanner.tabRegion.name} orders into a new report.` : 'Reads every order on this page and the ones after it.')}
      {privacy}
    </main>
  );
}
