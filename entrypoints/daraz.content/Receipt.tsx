import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import type { ScanView } from '@/lib/daraz/scanner';
import { plural } from '@/lib/format';
import { rs } from '@/lib/money';
import { keptItems, monthGroups, paidOf } from '@/lib/report';

/** The till receipt on the right; `footer` sits under it to balance the columns. */
export function Receipt({ v, footer }: { v: ScanView; footer?: ReactNode }) {
  const done = v.phase === 'done';
  const all = done ? keptItems(v.report) : v.readItems;
  // Printed in Daraz's list order, newest-read at the bottom, like a till receipt.
  const lines = v.readItems;
  const bodyRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useEffect(() => {
    const el = bodyRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  const groups = useMemo(() => (done ? monthGroups(all) : []), [done, all]);

  return (
    <div className="receipt-col">
      <div className="clip" />
      <div className="receipt">
        <div className="r-head"><span className="num">Receipt</span><span className="muted">{plural(all.length, 'item')}</span></div>
        {done ? (
          <div className="r-body scroll" tabIndex={0} aria-label="All items by month">
            {groups.map((g) => (
              <div key={g.key}>
                <div className="g-head"><span>{g.label}</span><span>{rs(g.total)}</span></div>
                {g.items.map((l) => (
                  <div key={l.id} className="r-line"><span>{l.name}</span><strong>{rs(l.paid)}</strong></div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div
            className="r-body scroll"
            aria-live="off"
            tabIndex={0}
            aria-label="Items read so far"
            ref={bodyRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
          >
            {lines.map((l) => (
              <div key={l.id} className="r-line print"><span>{l.name}</span><strong>{rs(l.paid)}</strong></div>
            ))}
            {!lines.length && <div className="r-empty">Your items print here as orders are read.</div>}
          </div>
        )}
        <div className="r-total"><span>{done ? 'Total paid' : 'Total so far'}</span><span className="num">{rs(paidOf(all))}</span></div>
      </div>
      <Icon name="receipt-edge" className="zigzag" />
      {footer}
    </div>
  );
}
