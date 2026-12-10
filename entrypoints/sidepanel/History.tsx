import { useState } from 'react';
import { ConfirmBox } from '@/components/ConfirmBox';
import { RegionName } from '@/components/Icon';
import { deleteAllReports, deleteReport } from '@/components/useReport';
import { dateOf, plural, whenText } from '@/lib/format';
import { formatMoney } from '@/lib/money';
import { DEFAULT_REGION, regionById } from '@/lib/regions';
import type { Report } from '@/lib/types';

/**
 * Every report, newest first. The latest is what "Check new orders" refreshes; older ones
 * are earlier full scans, kept until deleted.
 */
export function History({
  reports,
  viewing,
  canFullScan,
  scanRunning,
  onView,
  onBack,
  onFullScan
}: {
  reports: Report[];
  viewing: string | null;
  canFullScan: boolean;
  /** A scan is running: deleting now would break the report it's saving into. */
  scanRunning: boolean;
  onView: (id: string) => void;
  onBack: () => void;
  onFullScan: () => void;
}) {
  // Which delete is being confirmed: one report's id, or all of them.
  const [confirm, setConfirm] = useState<string | 'all' | null>(null);

  return (
    <main className="panel history">
      <header className="top">
        <button className="link-btn" onClick={onBack}>
          ← Back
        </button>
        <h1 className="grow">All my reports</h1>
        <button
          className="link-btn danger"
          onClick={() => setConfirm('all')}
          aria-expanded={confirm === 'all'}
          disabled={scanRunning}
          title={scanRunning ? 'Wait for the scan to finish, or pause it, before deleting' : undefined}
        >
          Delete all
        </button>
      </header>
      {confirm === 'all' && (
        <ConfirmBox
          className="top-confirm"
          message={`Delete all ${plural(reports.length, 'report')} from this browser? Daraz isn't affected.`}
          confirmLabel="Delete all"
          busyLabel="Deleting…"
          onConfirm={deleteAllReports}
          onCancel={() => setConfirm(null)}
        />
      )}
      <p className="muted small history-note">"Check new orders" keeps your latest report current. A full rescan starts a new report, and the one before it is kept here.</p>

      <ul className="history-list">
        {reports.map((r, i) => (
          <li key={r.id} className={r.id === viewing ? 'card on' : 'card'}>
            <ReportCard report={r} latest={i === 0} />
            {confirm === r.id ? (
              <ConfirmBox
                message="Delete this report from this browser? Daraz isn't affected."
                confirmLabel="Delete"
                busyLabel="Deleting…"
                onConfirm={() => deleteReport(r.id)}
                onCancel={() => setConfirm(null)}
              />
            ) : (
              <div className="history-actions">
                <button className="btn btn-secondary btn-sm" onClick={() => onView(r.id)}>
                  {r.id === viewing ? 'Viewing' : 'View'}
                </button>
                <button
                  className="link-btn"
                  onClick={() => setConfirm(r.id)}
                  disabled={scanRunning}
                  title={scanRunning ? 'Wait for the scan to finish, or pause it, before deleting' : undefined}
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <section className="history-foot">
        <button className="btn btn-secondary" onClick={onFullScan} disabled={!canFullScan} title={canFullScan ? '' : 'Go to My Orders on Daraz first'}>
          Start a full rescan
        </button>
        <p className="muted xs">Reads every order again into a new report. Use it if something looks off.</p>
      </section>
    </main>
  );
}

function ReportCard({ report: r, latest }: { report: Report; latest: boolean }) {
  const region = regionById(r.region) ?? DEFAULT_REGION;
  return (
    <>
      <div className="between">
        <strong>{dateOf(r.createdAt)}</strong>
        {latest ? <span className="tag">Latest</span> : null}
      </div>
      <div className="muted small">
        <RegionName region={region} /> · {plural(r.orderCount, 'order')}
        {r.updates ? ` · updated ${whenText(r.updatedAt)}` : ''}
      </div>
      <div className="num history-total">{formatMoney(r.totalPaid, region)}</div>
    </>
  );
}
