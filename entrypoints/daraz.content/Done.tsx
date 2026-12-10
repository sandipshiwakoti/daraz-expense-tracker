import { useEffect, useMemo, useState } from 'react';
import { MONTHS, plural } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason } from '@/lib/spend';
import { biggest, countText, deliveryOf, monthGroups, orderCount, paidOf, priceOf, voucherOf } from '@/lib/report';
import type { Item } from '@/lib/types';
import type { Region } from '@/lib/regions';
import { Flag } from '@/components/Icon';
import { Diagnostic } from './Diagnostic';

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts up from zero to `target` once, easing out, so the total lands like a result. */
function useCountUp(target: number, ms = 900) {
  const [n, setN] = useState(() => (reduceMotion() ? target : 0));
  useEffect(() => {
    if (reduceMotion()) {
      setN(target);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

const pctOf = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/**
 * Where the money went, as one bar: items, then delivery on top, with the
 * voucher savings hatched off the end. What's left is what you paid.
 */
function Breakdown({ items }: { items: Item[] }) {
  const price = priceOf(items);
  const delivery = deliveryOf(items);
  const voucher = voucherOf(items);
  const gross = Math.max(1, price + delivery);
  const [grown, setGrown] = useState(reduceMotion());
  useEffect(() => {
    const t = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const w = (x: number) => `${grown ? (x / gross) * 100 : 0}%`;
  return (
    <section className="bd reveal" style={{ animationDelay: '.1s' }} aria-label="Where your money went">
      <div className="bd-title">Where your money went</div>
      <div className="bd-bar" aria-hidden="true">
        <span className="bd-items" style={{ width: w(price) }} />
        <span className="bd-del" style={{ width: w(delivery) }} />
        <span className="bd-save" style={{ width: w(voucher) }} />
      </div>
      <div className="bd-legend">
        <span><i className="sw sw-items" />Items <b>{rs(price)}</b></span>
        <span><i className="sw sw-del" />Delivery <b>+ {rs(delivery)}</b></span>
        <span className="green"><i className="sw sw-save" />Vouchers <b>− {rs(voucher)}</b></span>
      </div>
    </section>
  );
}

/** Biggest month, with the months around it as a tiny chart. */
function MonthTile({ items, total }: { items: Item[]; total: number }) {
  // monthGroups runs newest first; the chart reads left to right in time.
  const groups = useMemo(() => monthGroups(items).slice(0, 8).reverse(), [items]);
  const top = groups.reduce((a, g) => (g.total > a.total ? g : a), groups[0]);
  const max = Math.max(1, top.total);
  return (
    <div className="find reveal" style={{ animationDelay: '.25s' }}>
      <div className="find-k">Biggest month</div>
      <div className="mini-bars" aria-hidden="true">
        {groups.map((g) => (
          <span key={g.key} className={g === top ? 'on' : ''} style={{ height: `${Math.max(8, (g.total / max) * 100)}%` }} title={g.label} />
        ))}
      </div>
      <div className="find-v">{MONTHS[Number(top.key.split('-')[1])].slice(0, 3)} {top.key.split('-')[0]}</div>
      <div className="find-s">{rs(top.total)} · {pctOf(top.total, total)}% of total</div>
    </div>
  );
}

/** Biggest single buy, with its photo. */
function BuyTile({ buy, total }: { buy: Item; total: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="find reveal" style={{ animationDelay: '.4s' }}>
      <div className="find-k">Biggest buy</div>
      <div className="buy">
        {buy.imageUrl && !failed ? (
          <img src={buy.imageUrl} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        ) : (
          <span className="buy-ph" aria-hidden="true" />
        )}
        <span className="buy-name" title={buy.name}>{buy.name}</span>
      </div>
      <div className="find-v">{rs(buy.paid)}</div>
      <div className="find-s">{pctOf(buy.paid, total)}% of total</div>
    </div>
  );
}

/** One dot per order: orange when you paid for delivery, green when it was free. */
function DeliveryTile({ items }: { items: Item[] }) {
  const perOrder = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of items) m.set(x.orderNo, (m.get(x.orderNo) || 0) + x.deliveryShare);
    return [...m.values()];
  }, [items]);
  const free = perOrder.filter((d) => d === 0).length;
  const avg = perOrder.length ? Math.round(deliveryOf(items) / perOrder.length) : 0;
  const dots = perOrder.slice(0, 40);
  return (
    <div className="find reveal" style={{ animationDelay: '.55s' }}>
      <div className="find-k">Delivery</div>
      <div className="dots" aria-hidden="true">
        {dots.map((d, i) => (
          <span key={i} className={d === 0 ? 'free' : ''} style={{ animationDelay: `${0.6 + i * 0.02}s` }} />
        ))}
      </div>
      <div className="find-v">{rs(avg)} <small>avg per order</small></div>
      <div className="find-s">{free ? `${free} of ${plural(perOrder.length, 'order')} had free delivery` : `Paid on all ${plural(perOrder.length, 'order')}`}</div>
    </div>
  );
}

/** What a scan saw but didn't count, by reason, with the items one tap away. */
function LeftOut({ all }: { all: Item[] }) {
  const left = all.filter((x) => !isCounted(x.status));
  if (!left.length) return null;
  const byReason = new Map<string, number>();
  for (const x of left) byReason.set(leftOutReason(x.status), (byReason.get(leftOutReason(x.status)) || 0) + 1);
  return (
    <details className="leftout reveal" style={{ animationDelay: '.7s' }}>
      <summary>
        <span className="lo-k">Not counted</span>
        {[...byReason].map(([r, n]) => (
          <span key={r} className="lo-chip">{n} {r.toLowerCase()}</span>
        ))}
        <span className="lo-more">See items</span>
      </summary>
      <ul>
        {left.map((x) => (
          <li key={x.id}><span>{x.name}</span><span className="badge">{leftOutReason(x.status)}</span></li>
        ))}
      </ul>
    </details>
  );
}

export function Done({ region, items, all, update, note, diagnostic, onOpen, onRescan, onClose }: { region: Region; items: Item[]; all: Item[]; update: { read: number; upToDate: number } | null; note: string; diagnostic: string | null; onOpen: () => void; onRescan: () => void; onClose: () => void }) {
  const total = paidOf(items);
  const shown = useCountUp(total);
  const { buy } = biggest(items);
  const orders = orderCount(items);
  const badge = update
    ? update.read
      ? `Report updated · ${plural(update.read, 'order')} read${update.upToDate ? `, ${update.upToDate} already up to date` : ''}`
      : 'Already up to date'
    : `Scan complete · ${plural(orderCount(all), 'order')} read`;

  return (
    <div className="body done">
      <p className="done-badge">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
        {badge}
      </p>
      <p className="lede">
        You've spent on{' '}
        <span className="nowrap-group">
          Daraz {region.name}
          <Flag region={region} height={15} />
        </span>
      </p>
      <h1 className="h-total num" aria-label={rs(total)}>{rs(shown)}</h1>
      <p className="sub">{items.length ? countText(items, true) : 'No completed orders to count yet.'}</p>

      {items.length > 0 && <Breakdown items={items} />}

      {buy && orders > 0 && (
        <>
          <div className="found-head reveal" style={{ animationDelay: '.2s' }}>What the scan found</div>
          <div className="finds">
            <MonthTile items={items} total={total} />
            <BuyTile buy={buy} total={total} />
            <DeliveryTile items={items} />
          </div>
        </>
      )}
      <LeftOut all={all} />

      <div className="actions">
        <button className="btn primary" onClick={onOpen}>Open full report</button>
        <button className="btn outline" onClick={onRescan}>Check again</button>
        <button className="btn link" onClick={onClose}>Close</button>
      </div>
      {note && <p className="hint" role="status">{note}</p>}
      {diagnostic && <Diagnostic text={diagnostic} summary="Only one page of orders was read. Have more? Copy these details" />}
    </div>
  );
}
