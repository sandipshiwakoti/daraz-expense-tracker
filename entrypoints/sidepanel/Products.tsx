import { useState, type ReactNode, type Ref } from 'react';
import { plural, shortDate } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason, leftOutWhy } from '@/lib/spend';
import type { Item } from '@/lib/types';

export type Sort = 'new' | 'high';
/** Which products the list shows: those in the total, or those left out of it. */
export type ListView = 'counted' | 'excluded';

const SORTS: [Sort, string][] = [
  ['new', 'Newest'],
  ['high', 'Highest']
];

/** The products card: count and export, search, what to show and sort, then the list. */
export function Products({
  rows,
  periodItems,
  sort,
  onSort,
  query,
  onQuery,
  countedCount,
  excludedCount,
  view,
  onView,
  exportMenu,
  listRef
}: {
  rows: Item[];
  /** Counted items in the period, to tell a product's order-mates apart. */
  periodItems: Item[];
  sort: Sort;
  onSort: (s: Sort) => void;
  query: string;
  onQuery: (q: string) => void;
  countedCount: number;
  excludedCount: number;
  view: ListView;
  onView: (v: ListView) => void;
  /** The Export menu, shown in the card's header. */
  exportMenu: ReactNode;
  listRef: Ref<HTMLDivElement>;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => setOpen(open === id ? null : id);
  const views: [ListView, string, number][] = [
    ['counted', 'Counted', countedCount],
    ['excluded', 'Not counted', excludedCount]
  ];

  return (
    <section className="products" aria-label="Products">
      <div className="list-head">
        <h2>
          Products <span className="count">{rows.length}</span>
        </h2>
        <div className="head-tools">
          <label className="sort">
            <span className="visually-hidden">Sort by</span>
            <select value={sort} onChange={(e) => onSort(e.target.value as Sort)}>
              {SORTS.map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          {exportMenu}
        </div>
      </div>

      <label className="search">
        <span className="visually-hidden">Search products</span>
        <svg className="search-icon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" /><path d="M13.2 13.2L17 17" /></svg>
        <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search products" />
      </label>

      {excludedCount > 0 && (
        <div role="group" aria-label="Show" className="chips">
          {views.map(([id, label, n]) => (
            <button key={id} data-view={id} aria-pressed={view === id} className={view === id ? 'on' : ''} onClick={() => onView(id)}>
              {label} <span className="chip-n">{n}</span>
            </button>
          ))}
        </div>
      )}

      <div className="list" tabIndex={0} aria-label="Product list" ref={listRef}>
        {rows.map((x) =>
          isCounted(x.status) ? (
            <CountedRow key={x.id} item={x} open={open === x.id} onToggle={() => toggle(x.id)} orderMates={periodItems.filter((y) => y.orderNo === x.orderNo).length - 1} />
          ) : (
            <ExcludedRow key={x.id} item={x} open={open === x.id} onToggle={() => toggle(x.id)} />
          )
        )}
        {!rows.length && <p className="none">{query ? 'No products match. Try another name or period.' : 'Nothing here for this period.'}</p>}
      </div>
    </section>
  );
}

function Thumb({ src }: { src: string }) {
  return src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="thumb-empty" aria-hidden="true" />;
}

/** A product in the total: what it cost, and its share of delivery and vouchers. */
function CountedRow({ item: x, open, onToggle, orderMates }: { item: Item; open: boolean; onToggle: () => void; orderMates: number }) {
  return (
    <div className="row">
      <button aria-expanded={open} onClick={onToggle}>
        <Thumb src={x.imageUrl} />
        <span className="grow">
          <span className="name" title={x.name}>{x.name}</span>
          <span className="muted xs">
            {shortDate(x.placedAt)}
            {x.qty > 1 ? ` · ${x.qty} pcs` : ''}
          </span>
        </span>
        <strong>{rs(x.paid)}</strong>
      </button>
      {open && (
        <div className="detail">
          {x.variant && <div className="muted">{x.variant}</div>}
          <Line label={`Item price${x.qty > 1 ? ` (${x.qty} × ${rs(x.unitPrice)})` : ''}`} value={rs(x.unitPrice * x.qty)} />
          <Line label={orderMates ? 'Share of delivery' : 'Delivery'} value={`+ ${rs(x.deliveryShare)}`} />
          <Line label={orderMates ? 'Share of voucher' : 'Voucher'} value={`− ${rs(x.voucherShare)}`} tone="green" />
          {x.refund ? <Line label="Partial refund" value={`− ${rs(x.refund)}`} tone="green" /> : null}
          <div className="order-line muted">
            Order {x.orderNo}
            {orderMates ? `, with ${plural(orderMates, 'other item')}` : ''}
          </div>
        </div>
      )}
    </div>
  );
}

/** A product seen but not in the total, with the reason. */
function ExcludedRow({ item: x, open, onToggle }: { item: Item; open: boolean; onToggle: () => void }) {
  return (
    <div className="row left">
      <button aria-expanded={open} onClick={onToggle}>
        <Thumb src={x.imageUrl} />
        <span className="grow">
          <span className="name" title={x.name}>{x.name}</span>
          <span className="muted xs">
            {shortDate(x.placedAt)} · <span className="nc-reason">{leftOutReason(x.status)}</span>
          </span>
        </span>
        <span className="muted nowrap">{rs(x.unitPrice * x.qty)}</span>
      </button>
      {open && (
        <div className="detail">
          <div>{leftOutWhy(x.status)}</div>
          {x.variant && <div className="muted">{x.variant}</div>}
          <div className="order-line muted">Order {x.orderNo}</div>
        </div>
      )}
    </div>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: 'green' }) {
  return (
    <div className={tone ? `between ${tone}` : 'between'}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
