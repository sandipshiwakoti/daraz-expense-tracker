import { useEffect, useMemo, useRef, useState } from 'react';
import { BoxIcon, Brand, ListIcon, ReceiptIcon, StateIcon, type StateIconKind } from '@/components/icons';
import { darazUrls, DEFAULT_REGION, regionOfUrl } from '@/lib/regions';
import type { ScanView, Scanner, Tick } from '@/lib/daraz/scanner';
import { MONTHS, plural, shortDate, timeText } from '@/lib/format';
import { onVisit, pageVisits, type PageVisit } from '@/lib/daraz/guard';
import { rs } from '@/lib/money';
import { clockAt, durationText, tipsFor } from '@/lib/insights';
import { isCounted, leftOutReason } from '@/lib/spend';
import { biggest, countText, deliveryOf, keptItems, monthGroups, paidOf, priceOf, voucherOf } from '@/lib/report';
import type { Item } from '@/lib/types';

const MAX_COLUMNS = 120;

export function ScanModal({ scanner, passThrough }: { scanner: Scanner; passThrough: (on: boolean) => void }) {
  const [v, setV] = useState<ScanView>(scanner.view);
  const [closed, setClosed] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastText, setToastText] = useState('');
  const [stopping, setStopping] = useState(false);
  const [note, setNote] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = scanner.subscribe((next) => {
      setV(next);
      if (next.phase !== 'prep' && next.phase !== 'reading') setStopping(false);
      if (next.phase === 'stopped') {
        setToastText("Scan stopped. What's read so far is saved; scanning again continues from here.");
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
    const t = setTimeout(() => setToast(false), 6000);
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
        <StateIcon kind="captcha" size={32} />
        <span>Complete Daraz's check on the page. The scan carries on by itself.</span>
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
                {stopping ? 'Stopping…' : 'Stop scan'}
              </button>
            )}
          </div>
          {v.phase === 'done' ? (
            <Done items={keptItems(v.report)} all={v.report} update={v.scanMode === 'update' ? { read: v.total, upToDate: v.upToDate } : null} note={note} diagnostic={v.diagnostic} onOpen={openReport} onRescan={() => void scanner.run('update')} onClose={close} />
          ) : v.phase === 'needs' && v.need ? (
            <Needs v={v} scanner={scanner} onClose={close} />
          ) : (
            <Reading v={v} />
          )}
        </div>
        <Receipt v={v} />
      </div>
    </div>
  );
}

// ---------- Reading ----------

function Reading({ v }: { v: ScanView }) {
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
                    <span className="pulse"><ListIcon size={88} /></span>
                    <span className="opening-label">Opening your order list…</span>
                  </span>
                )}
              </div>
            ) : cur || (pre && img) ? (
              img && !imgFailed ? <img src={img} alt="" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} /> : <BoxIcon />
            ) : (
              <span className="opening" aria-hidden="true">
                <span className="pulse"><ReceiptIcon size={88} /></span>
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

/**
 * A rotating card of shopping tips and facts, so a long scan has something
 * worth reading. Pauses while hovered or focused.
 */
function WhileYouWait({ items }: { items: Item[] }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1000) + 1);
  // Recompute only when the order count changes enough to matter.
  const orderCount = useMemo(() => new Set(items.map((x) => x.orderNo)).size, [items]);
  const enough = Math.min(orderCount, 6);
  const insights = useMemo(() => tipsFor(items, seed), [enough, seed]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || insights.length < 2) return;
    const t = setInterval(() => setI((n) => n + 1), 8000);
    return () => clearInterval(t);
  }, [paused, insights.length]);
  const cur = insights[i % insights.length];
  if (!cur) return null;
  return (
    <section
      className="wait"
      aria-label="While you wait"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="wait-head">
        <span className="wait-kind">{cur.kind}</span>
      </div>
      <p key={`${i}-${cur.text}`} className="wait-text">{cur.text}</p>
    </section>
  );
}

interface Column { paid: number | null; month: number | null; current: boolean; label: string | null }

/** One bar per order (bucketed past 120), oldest on the left; reading runs right to left. */
function Timeline({ ticks, index, prep }: { ticks: Tick[]; index: number; prep: boolean }) {
  const cols = useMemo<Column[]>(() => {
    const ordered = ticks.map((t, i) => ({ ...t, current: i === index })).reverse();
    const size = Math.max(1, Math.ceil(ordered.length / MAX_COLUMNS));
    const out: Column[] = [];
    for (let i = 0; i < ordered.length; i += size) {
      const chunk = ordered.slice(i, i + size);
      const read = chunk.every((t) => t.paid != null);
      out.push({
        paid: read ? chunk.reduce((a, t) => a + (t.paid || 0), 0) : null,
        month: chunk[chunk.length - 1].month,
        current: chunk.some((t) => t.current),
        label: null
      });
    }
    // Month name under the last bar of each month, if there's room.
    let lastLabelAt = -Infinity;
    const gapNeeded = Math.max(3, Math.ceil(out.length / 12));
    for (let i = 0; i < out.length; i++) {
      const c = out[i];
      if (c.paid == null || c.month == null) continue;
      const nextMonth = out[i + 1]?.month;
      if ((i === out.length - 1 || nextMonth !== c.month) && i - lastLabelAt >= gapNeeded) {
        c.label = MONTHS[c.month].slice(0, 3);
        lastLabelAt = i;
      }
    }
    return out;
  }, [ticks, index]);

  const maxPaid = Math.max(1, ...cols.map((c) => c.paid || 0));
  const n = Math.max(cols.length, 1);
  const headAt = cols.findIndex((c) => c.current);
  const gap = n > 60 ? 1 : 3;

  return (
    <>
      <div className="ticks" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap }} aria-hidden="true">
        {cols.map((c, i) => (
          <div key={i} style={{ height: c.paid != null ? 14 + Math.round((c.paid / maxPaid) * 46) : 6, background: c.paid != null ? '#FF5B14' : c.current ? '#FFB48F' : '#D9DBD3' }} />
        ))}
        {!prep && headAt >= 0 && <div className="head" style={{ left: `${((headAt + 0.5) / n) * 100}%` }} />}
      </div>
      <div className="tick-labels" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap }} aria-hidden="true">
        {cols.map((c, i) => <div key={i}>{c.label && <span>{c.label}</span>}</div>)}
      </div>
    </>
  );
}

// ---------- Done ----------

/**
 * The reassurance line, with a quiet "What does it read?" link. Opens a plain
 * answer; the exact page addresses are one more tap away for anyone who
 * wants to check (from the guard's own log).
 */
function ReadOnlyNote() {
  const [open, setOpen] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [visits, setVisits] = useState<PageVisit[]>(pageVisits());
  useEffect(() => {
    const off = onVisit(() => setVisits(pageVisits()));
    return () => void off();
  }, []);
  const orders = visits.filter((x) => x.kind === 'order details').length;
  return (
    <div className="readonly">
      <p className="hint small">
        <strong>Read-only.</strong> Nothing is bought, changed or sent anywhere, and your results stay in this browser.{' '}
        <button className="text-link" aria-expanded={open} onClick={() => setOpen(!open)}>
          What does it read?
        </button>
      </p>
      {open && (
        <div className="readonly-more">
          <p>
            Just your orders: your order list, and each order's own page on {location.hostname}. The same pages you can open yourself,
            nothing else.{orders ? ` ${plural(orders, 'order')} read so far.` : ''}
          </p>
          {visits.length > 0 && (
            <button className="text-link" aria-expanded={showPages} onClick={() => setShowPages(!showPages)}>
              {showPages ? 'Hide page addresses' : 'Show page addresses'}
            </button>
          )}
          {showPages && (
            <ol className="pages">
              {visits
                .slice()
                .reverse()
                .slice(0, 200)
                .map((x, k) => (
                  <li key={`${x.at}-${k}`}>
                    <span className="pages-time">{timeText(x.at)}</span>
                    <code>{x.path}</code>
                  </li>
                ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/** What a scan saw but didn't count, and why. */
function LeftOut({ all }: { all: Item[] }) {
  const left = all.filter((x) => !isCounted(x.status));
  if (!left.length) return null;
  const byReason = new Map<string, Item[]>();
  for (const x of left) {
    const r = leftOutReason(x.status);
    byReason.set(r, [...(byReason.get(r) || []), x]);
  }
  const summary = [...byReason].map(([r, xs]) => `${xs.length} ${r.toLowerCase()}`).join(', ');
  return (
    <details className="diag left-out-list">
      <summary>Not in your total: {summary}</summary>
      <ul>
        {left.map((x) => (
          <li key={x.id}><span>{x.name}</span><span className="badge">{leftOutReason(x.status)}</span></li>
        ))}
      </ul>
    </details>
  );
}

function Done({ items, all, update, note, diagnostic, onOpen, onRescan, onClose }: { items: Item[]; all: Item[]; update: { read: number; upToDate: number } | null; note: string; diagnostic: string | null; onOpen: () => void; onRescan: () => void; onClose: () => void }) {
  const { month, buy } = biggest(items);
  return (
    <div className="body">
      {update && (
        <p className="update-note">
          {update.read
            ? `Report updated: ${plural(update.read, 'new or changed order')} read${update.upToDate ? `, ${update.upToDate} already up to date` : ''}.`
            : 'Your report was already up to date.'}
        </p>
      )}
      <p className="lede">You've spent on Daraz</p>
      <h1 className="h-total num">{rs(paidOf(items))}</h1>
      <p className="sub">{items.length ? `${countText(items, true)}. Only completed purchases are counted.` : 'No completed orders to count yet.'}</p>
      <div className="three">
        <div><div className="k">Items at checkout</div><div className="v">{rs(priceOf(items))}</div></div>
        <div><div className="k">Delivery fees</div><div className="v">+ {rs(deliveryOf(items))}</div></div>
        <div className="green"><div className="k">Saved with vouchers</div><div className="v">− {rs(voucherOf(items))}</div></div>
      </div>
      <LeftOut all={all} />
      {month && buy && (
        <div className="two">
          <div className="tile"><div className="k">Biggest month</div><div className="tv">{month.label}, {rs(month.total)}</div></div>
          <div className="tile"><div className="k">Biggest buy</div><div className="tv">{buy.name}, {rs(buy.paid)}</div></div>
        </div>
      )}
      <div className="actions">
        <button className="btn primary" onClick={onOpen}>Open full report</button>
        <button className="btn outline" onClick={onRescan}>Update again</button>
        <button className="btn link" onClick={onClose}>Close</button>
      </div>
      {note && <p className="hint" role="status">{note}</p>}
      {diagnostic && <Diagnostic text={diagnostic} summary="Only one page of orders was read. Have more? Copy these details" />}
    </div>
  );
}

// ---------- When a scan needs you ----------

function Needs({ v, scanner, onClose }: { v: ScanView; scanner: Scanner; onClose: () => void }) {
  const n = v.need!.orderIndex + 1;
  const readOrders = v.ticks.filter((t) => t.paid != null).length;
  const copy: Record<string, { icon: StateIconKind; title: string; body: string; action: string; run: () => void }> = {
    captcha: {
      icon: 'captcha',
      title: "Daraz wants to check it's you",
      body: `The page is unblurred so you can complete the check. The scan continues from order ${n}.`,
      action: 'Show the check',
      run: () => scanner.reveal()
    },
    login: {
      icon: 'login',
      title: 'Sign in to Daraz to continue',
      body: readOrders ? `Your Daraz session ended. The ${plural(readOrders, 'order')} already read ${readOrders === 1 ? 'is' : 'are'} saved.` : 'Daraz needs you to sign in before your orders can be read.',
      action: 'Open Daraz sign in',
      run: () => (location.href = darazUrls(regionOfUrl(location.href) ?? DEFAULT_REGION).loginUrl)
    },
    network: v.total
      ? { icon: 'network', title: `Order ${n} didn't load`, body: "Check your connection, then retry. It isn't in your total until it loads.", action: `Retry order ${n}`, run: () => scanner.retry() }
      : { icon: 'network', title: "Your order list didn't load", body: 'Check your connection, then retry.', action: 'Retry', run: () => scanner.retry() },
    blocked: {
      icon: 'blocked',
      title: `Order ${n} couldn't be read`,
      body: 'Daraz stopped this page from opening inside the scan. Orders already read are saved.',
      action: 'Close',
      run: onClose
    }
  };
  const c = copy[v.need!.kind];
  return (
    <div className="body needs" role="alert">
      <StateIcon kind={c.icon} />
      <h1 className="h-needs">{c.title}</h1>
      <p className="needs-body">{c.body}</p>
      <div className="actions">
        <button className="btn primary" onClick={c.run}>{c.action}</button>
        {v.need!.kind !== 'blocked' && <button className="btn link" onClick={onClose}>Close</button>}
      </div>
      {v.diagnostic && <Diagnostic text={v.diagnostic} />}
    </div>
  );
}

/** What the scan saw, so it can be shared to fix the parser. Holds no names or addresses. */
function Diagnostic({ text, summary = 'What the scan saw' }: { text: string; summary?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
  };
  return (
    <details className="diag">
      <summary>{summary}</summary>
      <pre>{text}</pre>
      <button className="btn outline small" onClick={copy}>{copied ? 'Copied' : 'Copy details'}</button>
    </details>
  );
}

// ---------- Receipt ----------

function Receipt({ v }: { v: ScanView }) {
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
      <svg aria-hidden="true" className="zigzag" viewBox="0 0 364 12" preserveAspectRatio="none">
        <path fill="#fff" d="M0 0H364V2L351 12 338 2 325 12 312 2 299 12 286 2 273 12 260 2 247 12 234 2 221 12 208 2 195 12 182 2 169 12 156 2 143 12 130 2 117 12 104 2 91 12 78 2 65 12 52 2 39 12 26 2 13 12 0 2Z" />
      </svg>
    </div>
  );
}
