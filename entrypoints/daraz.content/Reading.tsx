import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { ScanView } from '@/lib/daraz/scanner';
import { MONTHS, plural, shortDate } from '@/lib/format';
import { rs } from '@/lib/money';
import { clockAt, durationText } from '@/lib/insights';
import { isCounted, leftOutReason } from '@/lib/spend';
import { ReadOnlyNote } from './ReadOnlyNote';
import { Timeline } from './Timeline';
import { WhileYouWait } from './WhileYouWait';

/** Live list of steps while the order list is read, so nothing happens out of sight. */
function Activity({ v }: { v: ScanView }) {
  const lines = v.activity.slice(-5);
  return (
    <div className="activity">
      <div className="placed">What the scan is doing</div>
      <ol>
        {lines.length ? (
          lines.map((l, i) => (
            <li key={`${v.activity.length}-${i}`} className={i === lines.length - 1 ? 'current' : ''}>{l}</li>
          ))
        ) : (
          <li className="current">Starting</li>
        )}
      </ol>
    </div>
  );
}

export function Reading({ v }: { v: ScanView }) {
  const prep = v.phase === 'prep' || !v.total;
  const cur = v.current;
  const [imgFailed, setImgFailed] = useState(false);
  const pre = !cur && !prep ? v.preview : null;
  const img = cur?.items[0]?.imageUrl || pre?.[0]?.imageUrl;
  useEffect(() => setImgFailed(false), [img]);

  const readCount = v.ticks.filter((t) => t.paid != null).length;
  const pct = v.total ? Math.round((readCount / v.total) * 100) : 0;
  const eta = v.etaMs == null ? '' : v.etaMs < 60000 ? 'under a minute left' : `${durationText(v.etaMs)} left, done around ${clockAt(v.etaMs)}`;
  const lastRead = [...v.ticks].reverse().find((t) => t.paid != null && t.month != null);
  const whereDate = cur?.placedAt ?? null;
  const where = prep
    ? 'Starting with your newest order'
    : whereDate
      ? `Back through ${MONTHS[Number(whereDate.slice(5, 7)) - 1]} ${whereDate.slice(0, 4)}`
      : lastRead
        ? `Back through ${MONTHS[lastRead.month!]}`
        : 'Starting with your newest order';

  return (
    <div className="body">
      <p className="status" aria-live="polite">
        {prep
          ? `Step 1 of 2 · ${v.listPage ? `Page ${v.listPage}, ${plural(v.listFound, 'order')} found` : 'Opening your order list'}`
          : `Step 2 of 2 · Order ${Math.min(v.index + 1, v.total)} of ${v.total}`}
      </p>
      <h1 className="h-reading">{prep ? 'Finding your orders' : 'Reading your orders'}</h1>
      <div className="scan-row">
        <div className="scan-card">
          {((cur && cur.items.length > 1) || (pre && pre.length > 1)) && (
            <>
              <div className="stack s2" />
              <div className="stack s1" />
            </>
          )}
          <div className="scan-face">
            {prep ? (
              <div className="found" aria-hidden="true">
                {v.listPage ? (
                  <>
                    <span className="found-n">{v.listFound}</span>
                    <span>{v.listFound === 1 ? 'order found' : 'orders found'}</span>
                    <span className="found-p">page {v.listPage}</span>
                  </>
                ) : (
                  <span className="opening">
                    <span className="pulse"><Icon name="list" size={88} /></span>
                    <span className="opening-label">Opening your order list…</span>
                  </span>
                )}
              </div>
            ) : cur || (pre && img) ? (
              img && !imgFailed ? <img className="photo" src={img} alt="" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} /> : <Icon name="box" size={128} />
            ) : (
              <span className="opening" aria-hidden="true">
                <span className="pulse"><Icon name="receipt" size={88} /></span>
                <span className="found-p">Order {Math.min(v.index + 1, v.total)} of {v.total}</span>
              </span>
            )}
            <div className="beam" aria-hidden="true" />
          </div>
        </div>
        <div className="scan-info">
          {cur ? (
            <>
              <div className="placed">Placed {shortDate(cur.placedAt)}, {plural(cur.items.length, 'item')}</div>
              {cur.items.slice(0, 4).map((it) => {
                const counted = isCounted(it.status);
                return (
                  <div key={it.id} className={counted ? 'item-line' : 'item-line left-out'}>
                    <span>
                      {it.name}
                      {!counted && <span className="badge">{leftOutReason(it.status)} · not in total</span>}
                    </span>
                    <span className="nowrap">{rs(it.unitPrice * it.qty)}</span>
                  </div>
                );
              })}
              {cur.items.length > 4 && <div className="placed">+ {plural(cur.items.length - 4, 'more item')}</div>}
              {cur.counted ? (
                <>
                  <div className="fee"><span>Delivery</span><span>+ {rs(cur.deliveryFee)}</span></div>
                  <div className="fee green"><span>Voucher</span><span>− {rs(cur.voucher)}</span></div>
                  <div className="paid"><span>You paid</span><span className="num">{rs(cur.paid)}</span></div>
                </>
              ) : (
                <div className="not-counted">
                  Not in your total: {leftOutReason(cur.items[0]?.status || '').toLowerCase()}. You'll still see it in the report; only completed purchases count towards the total.
                </div>
              )}
            </>
          ) : prep ? (
            <Activity v={v} />
          ) : (
            <div className="loading" aria-live="polite">
              <div className="placed">Opening order {Math.min(v.index + 1, v.total)}'s page{pre ? `, ${plural(pre.length, 'item')}` : ''}</div>
              {pre ? (
                pre.slice(0, 4).map((p, k) => (
                  <div key={k} className="item-line"><span>{p.name}</span><span className="shim inline" /></div>
                ))
              ) : (
                <>
                  <div className="shim" style={{ width: '85%' }} />
                  <div className="shim" style={{ width: '60%' }} />
                </>
              )}
              <div className="fee"><span>Delivery</span><span className="shim inline" /></div>
              <div className="fee green"><span>Voucher</span><span className="shim inline" /></div>
              <div className="paid"><span>You paid</span><span className="shim inline big" /></div>
            </div>
          )}
        </div>
      </div>
      {!prep && v.activity.length > 0 && <p className="now" aria-live="polite">{v.activity[v.activity.length - 1]}</p>}
      <div className="where"><span>{where}</span><span className="muted">{prep ? '' : `${pct}% read${eta ? ', ' + eta : ''}`}</span></div>
      <Timeline ticks={v.ticks} index={v.index} prep={prep} />
      {!prep && <WhileYouWait items={v.readItems} />}
      <ReadOnlyNote />

    </div>
  );
}
