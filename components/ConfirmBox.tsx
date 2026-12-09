import { useState } from 'react';

/**
 * An in-page "are you sure?" box for destructive actions. Cancel has focus
 * first, so Enter never deletes by accident.
 */
export function ConfirmBox({
  message,
  confirmLabel,
  busyLabel,
  onConfirm,
  onCancel,
  className = ''
}: {
  message: string;
  confirmLabel: string;
  busyLabel: string;
  onConfirm: () => Promise<unknown>;
  onCancel: () => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className={`confirm ${className}`} role="alertdialog" aria-label={confirmLabel}>
      <p>{message}</p>
      <div className="confirm-actions">
        <button
          className="btn btn-danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
          }}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        <button className="btn btn-secondary" onClick={onCancel} autoFocus>
          Cancel
        </button>
      </div>
    </div>
  );
}
