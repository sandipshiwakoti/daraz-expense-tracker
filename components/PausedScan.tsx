import { useState } from 'react';
import { ConfirmBox } from '@/components/ConfirmBox';
import { RegionName } from '@/components/Icon';
import { plural, whenText } from '@/lib/format';
import type { Region } from '@/lib/regions';

export interface PausedInfo {
  read: number;
  total: number;
  at: number;
  region: Region;
  canContinue: boolean;
}

/**
 * A paused (or left mid-way) scan, shared by the popup and side panel: how
 * far it got, Continue, and Discard (with a confirm, since it drops what's read).
 */
export function PausedScan({ paused, onContinue, onDiscard }: { paused: PausedInfo; onContinue: () => void; onDiscard: () => Promise<unknown> }) {
  const [confirm, setConfirm] = useState(false);
  const pct = paused.total ? Math.round((paused.read / paused.total) * 100) : 0;
  return (
    <section className="paused" aria-label="Paused scan">
      <div className="paused-head">
        <span className="paused-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14"><rect x="4" y="3" width="3" height="10" rx="1" /><rect x="9" y="3" width="3" height="10" rx="1" /></svg>
        </span>
        <span className="paused-text">
          <strong>Scan paused</strong>
          <span>
            {paused.read} of {plural(paused.total, 'order')} read · {whenText(paused.at)}
          </span>
        </span>
      </div>
      <div className="paused-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Orders read">
        <span style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
      {confirm ? (
        <ConfirmBox
          message={`Discard this scan? The ${plural(paused.read, 'order')} read so far are dropped. Your reports stay as they are.`}
          confirmLabel="Discard"
          busyLabel="Discarding…"
          onConfirm={onDiscard}
          onCancel={() => setConfirm(false)}
        />
      ) : (
        <div className="paused-actions">
          <button className="btn btn-primary" onClick={onContinue} disabled={!paused.canContinue}>
            Continue scan
          </button>
          <button className="link-btn" onClick={() => setConfirm(true)}>
            Discard
          </button>
        </div>
      )}
      <p className="paused-note">
        {paused.canContinue
          ? 'Carries on from the next order. Starting a new scan discards this one.'
          : (
            <>
              Open My Orders on <RegionName region={paused.region} /> to continue.
            </>
          )}
      </p>
    </section>
  );
}
