import { useState } from 'react';
import { Brand, Mark } from '@/components/icons';
import { openPrivacy, scanRunning, send, useOrdersTab, useReport } from '@/components/useReport';
import { capitalize, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { countText, last12Months, paidOf } from '@/lib/report';
import { regionOfUrl } from '@/lib/regions';
import type { ScanMode } from '@/lib/types';

export function App() {
  const { loading, report, items, scan, lastScanAt, region } = useReport();
  const [note, setNote] = useState('');
  const ordersTab = useOrdersTab();

  const startScan = async (mode: ScanMode) => {
    await send({ type: 'scan:start', mode });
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

  if (loading) return <main className="popup" aria-busy="true" />;

  const running = scanRunning(scan);
  // The report's country, or before a first scan the Daraz tab's.
  const tabRegion = regionOfUrl(ordersTab.tab?.url);
  const place = (region ?? tabRegion)?.name;
  const reportButton = <button className="btn btn-primary push" onClick={openReport}>Open full report</button>;
  const canScan = ordersTab.onOrders && !running;
  // Update needs a report from the same Daraz country as this tab.
  const canUpdate = !!report && !!tabRegion && report.region === tabRegion.id;
  const scanButton = (label: string, mode: ScanMode) => (
    <button className="btn btn-secondary" onClick={() => startScan(mode)} disabled={!canScan} aria-describedby="scan-hint">
      {running ? 'Scanning…' : label}
    </button>
  );
  // Scanning works only on My Orders: say so, with a way to get there.
  const scanHint = (idle: string) =>
    note ? (
      <p className="hint" id="scan-hint" role="status">{note}</p>
    ) : running ? (
      <p className="hint" id="scan-hint" role="status">A scan is running in your Daraz tab.</p>
    ) : ordersTab.ready && !ordersTab.onOrders ? (
      <div className="guide" id="scan-hint">
        <span>Go to <strong>My Orders</strong> on Daraz, then open this again to scan.</span>
      </div>
    ) : (
      <p className="hint" id="scan-hint">{idle}</p>
    );

  if (!report) {
    return (
      <main className="popup">
        <Brand />
        <div className="hero"><Mark size={120} hero /></div>
        <h1 className="title">See what you've really spent on Daraz</h1>
        <p className="lead">Reads each order's details, including delivery fees and vouchers. Everything stays in your browser.</p>
        {reportButton}
        {scanButton('Scan my orders', 'full')}
        {tabRegion && ordersTab.onOrders && !running && !note ? (
          <p className="hint" id="scan-hint">Ready to scan your Daraz {tabRegion.name} orders.</p>
        ) : (
          scanHint('Reads every order on this page and the ones after it.')
        )}
      <button className="privacy-link" onClick={() => { void openPrivacy(); window.close(); }}>How it works &amp; privacy</button>
      </main>
    );
  }

  const months = last12Months(items);
  const max = Math.max(1, ...months.map((m) => m.total));

  return (
    <main className="popup">
      <Brand />
      <section className="card" aria-label="Spending summary">
        <div className="muted small">Spent on Daraz{place ? ` ${place}` : ''}</div>
        <div className="num total">{rs(paidOf(items))}</div>
        <div className="muted small">{countText(items)}</div>
        <div className="bars" role="img" aria-label={'Last 12 months: ' + months.map((m) => `${m.name} ${rs(m.total)}`).join(', ')}>
          {months.map((m) => (
            <div key={m.start} title={`${m.name}: ${rs(m.total)}`} style={{ height: Math.max(2, Math.round((m.total / max) * 44)), background: m.current ? 'var(--orange)' : 'var(--ink)' }} />
          ))}
        </div>
      </section>
      <div className="row divided"><span>This month</span><strong>{rs(months[11].total)}</strong></div>
      <div className="row">
        <span>Last scan</span>
        <span className="text-2">{lastScanAt ? capitalize(whenText(lastScanAt)) : '–'}</span>
      </div>
      {reportButton}
      {scanButton(canUpdate ? 'Update report' : 'Scan my orders', canUpdate ? 'update' : 'full')}
      {canUpdate && canScan && !note ? (
        <p className="hint" id="scan-hint">
          Reads only new orders and ones that could still change.{' '}
          <button className="text-link" onClick={() => startScan('full')} title="Reads every order again into a new report. This one moves to history.">
            Full rescan
          </button>
        </p>
      ) : (
        scanHint(report && tabRegion && !canUpdate ? `Scans your Daraz ${tabRegion.name} orders into a new report.` : 'Reads every order on this page and the ones after it.')
      )}
      <button className="privacy-link" onClick={() => { void openPrivacy(); window.close(); }}>How it works &amp; privacy</button>
    </main>
  );
}
