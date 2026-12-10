import { useEffect, useState } from 'react';

/** Rows of the mini order list in view at once. */
const VISIBLE = 6;
/** Thumbnail tints for the stand-in order rows (decorative only). */
const TINTS = ['#FDE3D3', '#EEEEEE', '#F6E7D8', '#E6EEE4', '#F3E3E0', '#ECE7E0'];

/**
 * Step 1: a miniature "My Orders" list scrolling past a reading band. Each row
 * is one real order found: when a page of the list arrives, its orders are
 * ticked off one by one and the count climbs with them; while the next page
 * loads, the row under the band shimmers and the next page number spins.
 */
export function Finder({ page, found }: { page: number; found: number }) {
  const shown = useTickedCount(found);
  const pending = found - shown;
  const waiting = pending === 0;

  // The band stays on the third row once the list has started to scroll.
  const base = Math.max(0, shown - (VISIBLE - 2));
  const rows: number[] = [];
  for (let i = Math.max(0, base - 1); i <= base + VISIBLE; i++) rows.push(i);

  const pages: number[] = [];
  for (let p = Math.max(1, page - 2); p <= page; p++) pages.push(p);

  return (
    <div className="finder" aria-hidden="true">
      <div className="finder-top">
        <div className="finder-count">
          <div key={shown} className={shown ? 'found-n bump' : 'found-n'}>{shown}</div>
          {shown > 0 && !waiting && <span key={`p${shown}`} className="plus">+1</span>}
          <div className="finder-label">{shown === 1 ? 'order found' : 'orders found'}</div>
        </div>
        <span className="finder-src">My Orders</span>
      </div>

      <div className="olist">
        <div className="band" style={{ transform: `translateY(${(shown - base) * 100}%)` }} />
        {rows.map((i) => {
          const state = i < shown ? 'is-found' : i === shown ? (waiting ? 'is-wait' : 'is-reading') : 'is-later';
          return (
            <div key={i} className={`orow ${state}`} style={{ transform: `translateY(${(i - base) * 100}%)` }}>
              <span className="othumb" style={{ background: TINTS[i % TINTS.length] }} />
              <span className="olines">
                <span style={{ width: `${48 + ((i * 37) % 42)}%` }} />
                <span style={{ width: `${26 + ((i * 23) % 22)}%` }} />
              </span>
              <span className="ocheck">
                <svg viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 6.2l2.3 2.3 4.7-5" /></svg>
              </span>
            </div>
          );
        })}
      </div>

      <div className="pager">
        {pages.map((p) => (
          <span key={p} className={p === page ? 'pgn done cur' : 'pgn done'}>{p}</span>
        ))}
        <span className={waiting ? 'pgn next' : 'pgn next idle'}>
          {waiting ? <span className="spin" /> : page + 1}
        </span>
        <span className="pager-note">{page ? (waiting ? `Opening page ${page + 1}` : `Page ${page}`) : 'Opening page 1'}</span>
      </div>
    </div>
  );
}

/**
 * Counts up to `target` one order at a time, quicker when many are waiting,
 * so a page of ten ticks through in about a second and a half.
 */
function useTickedCount(target: number) {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [n, setN] = useState(reduce ? target : 0);
  useEffect(() => {
    if (n === target) return;
    if (reduce || n > target) {
      setN(target);
      return;
    }
    const delay = Math.min(160, Math.max(60, 1500 / (target - n)));
    const t = setTimeout(() => setN((x) => Math.min(target, x + 1)), delay);
    return () => clearTimeout(t);
  }, [n, target, reduce]);
  return n;
}
