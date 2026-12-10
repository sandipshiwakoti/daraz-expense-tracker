import { useEffect, useRef, useState } from 'react';
import { Brand, Icon } from '@/components/Icon';
import { TIMING } from '@/lib/config';
import type { ScanView, Scanner } from '@/lib/daraz/scanner';
import { keptItems } from '@/lib/report';
import { Done } from './Done';
import { Needs } from './Needs';
import { Reading } from './Reading';
import { ReadOnlyNote } from './ReadOnlyNote';
import { Receipt } from './Receipt';

export function ScanModal({ scanner, passThrough }: { scanner: Scanner; passThrough: (on: boolean) => void }) {
  const [v, setV] = useState<ScanView>(scanner.view);
  const [closed, setClosed] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastText, setToastText] = useState('');
  const [stopping, setStopping] = useState(false);
  const [pausedDismissed, setPausedDismissed] = useState(false);
  const [note, setNote] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = scanner.subscribe((next) => {
      setV(next);
      if (next.phase !== 'prep' && next.phase !== 'reading') setStopping(false);
      if (next.phase !== 'paused') setPausedDismissed(false);
      if (next.phase === 'paused') {
        // The paused card stays until Continue or Close.
        setClosed(true);
        setToast(false);
      } else if (next.phase === 'stopped') {
        setToastText(next.endNote ?? 'Scan cancelled. Nothing was read yet, so nothing was saved.');
        setClosed(true);
        setToast(true);
      } else if (next.phase !== 'done') {
        setClosed(false);
        setToast(false);
      }
    });
    return () => void off();
  }, [scanner]);

  const showing = !closed && !v.revealed;

  // Blur the Daraz page while the modal is up; let clicks through when it isn't.
  useEffect(() => {
    document.body.style.filter = showing ? 'blur(3px)' : '';
    document.body.style.transition = 'filter .4s';
    document.documentElement.style.overflow = showing ? 'hidden' : '';
    passThrough(!showing);
  }, [showing, passThrough]);

  // "Report saved" shows for a few seconds after Close, then goes away.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), TIMING.toastMs);
    return () => clearTimeout(t);
  }, [toast]);

  const close = () => {
    setToastText('Report saved. Click the extension icon to see it any time.');
    setClosed(true);
    setToast(true);
  };

  useEffect(() => {
    if (showing) dialogRef.current?.focus();
  }, [showing, v.phase]);

  if (v.revealed) {
    return (
      <div className="float-card" role="status">
        <Icon name="state-captcha" size={32} />
        <span>Complete Daraz's check on the page. The scan carries on by itself.</span>
      </div>
    );
  }

  if (closed && v.phase === 'paused' && !pausedDismissed) {
    const read = v.ticks.filter((t) => t.paid != null).length;
    return (
      <div className="float-card paused-card" role="status">
        <span className="pause-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="16" height="16"><rect x="4" y="3" width="3" height="10" rx="1" /><rect x="9" y="3" width="3" height="10" rx="1" /></svg>
        </span>
        <span className="grow">
          <strong>Scan paused</strong>
          <span className="paused-sub">
            {read} of {v.total} orders read and saved. Continue now, or later from the extension.
          </span>
        </span>
        <span className="paused-actions">
          <button className="btn-light primary" onClick={() => void scanner.run('resume')}>Continue</button>
          <button className="btn-light" onClick={() => setPausedDismissed(true)}>Close</button>
        </span>
      </div>
    );
  }

  if (closed) {
    return toast ? (
      <div className="float-card dark toast" role="status">
        <span className="grow">{toastText}</span>
      </div>
    ) : null;
  }

  const openReport = async () => {
    const res = await chrome.runtime.sendMessage({ type: 'panel:open' }).catch(() => null);
    if (!res?.ok) {
      setNote('Click the extension icon to see your report.');
      return;
    }
    // The report is open beside the page: get the modal out of the way.
    setToast(false);
    setClosed(true);
  };

  return (
    <div className="overlay">
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Daraz Expense Tracker" tabIndex={-1} ref={dialogRef}>
        <div className="left">
          <div className="head-row">
            <Brand tile={52} mark={34} fontSize={26} />
            {(v.phase === 'prep' || v.phase === 'reading') && (
              <button className="btn outline small" disabled={stopping} onClick={() => { setStopping(true); scanner.stop(); }}>
                {v.phase === 'prep' ? (stopping ? 'Cancelling…' : 'Cancel') : stopping ? 'Pausing…' : 'Pause'}
              </button>
            )}
          </div>
          {v.phase === 'done' ? (
            <Done region={scanner.region} items={keptItems(v.report)} all={v.report} update={v.scanMode === 'update' ? { read: v.total, upToDate: v.upToDate } : null} note={note} diagnostic={v.diagnostic} onOpen={openReport} onRescan={() => void scanner.run('update')} onClose={close} />
          ) : v.phase === 'needs' && v.need ? (
            <Needs v={v} scanner={scanner} onClose={close} />
          ) : (
            <Reading v={v} />
          )}
        </div>
        <Receipt v={v} footer={<ReadOnlyNote />} />
      </div>
    </div>
  );
}

// ---------- Reading ----------
