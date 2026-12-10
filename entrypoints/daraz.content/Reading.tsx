import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { ScanView } from '@/lib/daraz/scanner';
import { capitalize, MONTHS, plural, shortDate } from '@/lib/format';
import { rs } from '@/lib/money';
import { clockAt, durationText, EST_MS_PER_ORDER } from '@/lib/insights';
import { isCounted, leftOutReason } from '@/lib/spend';
import { Finder } from './Finder';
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

/** Most bars the "up next" preview draws; past this each bar stands for a few orders. */
const PREVIEW_BARS = 120;

/**
 * Step 1's companion card: a preview of step 2. One bar appears for each
 * order found (the same bars step 2 fills in), with how long reading them
 * all should take.
 */
function UpNext({ found }: { found: number }) {
  const n = Math.min(found, PREVIEW_BARS);
  return (
    <section className="progress-card" aria-label="Up next">
      <div className="where">
        <span>Up next: reading each order</span>
        <span className="eta">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></svg>
          {found ? (
            <span>
              <b>{plural(found, 'order')} to read</b>
              <span className="muted">{capitalize(durationText(found * EST_MS_PER_ORDER))}</span>
            </span>
          ) : (
            <span className="muted">Counting your orders…</span>
          )}
        </span>
      </div>
      <div className={n > 40 ? 'ticks preview dense' : 'ticks preview'} style={{ gridTemplateColumns: `repeat(${Math.max(n, 20)}, minmax(0, 1fr))`, gap: n > 60 ? 1 : 3 }} aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} />
        ))}
      </div>
      <div className="tl-caption muted">
        One bar per order found. Next, each order's page opens a few seconds apart to read its price, delivery fee and vouchers.
      </div>
    </section>
  );
}

/** Items listed in the order card; it has a fixed height so the dialog doesn't jump between orders. */
const SHOWN_ITEMS = 2;

export function Reading({ v }: { v: ScanView }) {
  const prep = v.phase === 'prep' || !v.total;
  const cur = v.current;
  const [imgFailed, setImgFailed] = useState(false);
  const pre = !cur && !prep ? v.preview : null;
  const img = cur?.items[0]?.imageUrl || pre?.[0]?.imageUrl;
  useEffect(() => setImgFailed(false), [img]);

  const readCount = v.ticks.filter((t) => t.paid != null).length;
  const pct = v.total ? Math.round((readCount / v.total) * 100) : 0;
  // "About 6 min left" / "Less than a minute left", and the clock time it should finish.
  const etaLeft = v.etaMs == null ? '' : capitalize(`${durationText(v.etaMs)} left`);
  const etaAt = v.etaMs == null ? '' : `Done by about ${clockAt(v.etaMs)}`;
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
      <div className={prep ? 'scan-row finding' : 'scan-row'}>
        {prep ? (
          <Finder page={v.listPage} found={v.listFound} />
        ) : (
          <div className="scan-card">
            {((cur && cur.items.length > 1) || (pre && pre.length > 1)) && (
              <>
                <div className="stack s2" />
                <div className="stack s1" />
              </>
            )}
            <div className="scan-face">
              {cur || (pre && img) ? (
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
        )}
        <div className="scan-info">
          {cur ? (
            <>
              <div className="placed">Placed {shortDate(cur.placedAt)}, {plural(cur.items.length, 'item')}</div>
              {cur.items.slice(0, SHOWN_ITEMS).map((it) => {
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
              {cur.items.length > SHOWN_ITEMS && <div className="placed">+ {plural(cur.items.length - SHOWN_ITEMS, 'more item')}</div>}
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
                pre.slice(0, SHOWN_ITEMS).map((p, k) => (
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
      {!prep && (
        <section className="progress-card" aria-label="Progress">
          <div className="where">
            <span>{where}</span>
            <span className="eta">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></svg>
              {readCount && etaLeft ? (
                <span>
                  <b>{etaLeft}</b>
                  <span className="muted">{etaAt}</span>
                </span>
              ) : (
                <span className="muted">Working out time left…</span>
              )}
            </span>
          </div>
          <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Orders read">
            <span style={{ width: `${Math.max(pct, 1)}%` }} />
          </div>
          <div className="pcount muted">
            {readCount} of {plural(v.total, 'order')} read · {pct}%
          </div>
          <Timeline ticks={v.ticks} index={v.index} prep={prep} />
          <div className="tl-caption muted">Each bar is one order, newest on the right. Taller means you paid more.</div>
        </section>
      )}
      {prep && <UpNext found={v.listFound} />}
      <WhileYouWait items={v.readItems} />

    </div>
  );
}
