import { useState, type Ref } from 'react';
import { plural, shortDate } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason, leftOutWhy } from '@/lib/spend';
import type { Item } from '@/lib/types';

export type Sort = 'new' | 'high';

const SORTS: [Sort, string][] = [
  ['new', 'Newest'],
  ['high', 'Highest']
];

/** The products card: sort, search, "Excluded" switch, and the list. */
export function Products({
  rows,
  periodItems,
  sort,
  onSort,
  query,
  onQuery,
  excludedCount,
  showExcluded,
  onShowExcluded,
  listRef
}: {
  rows: Item[];
  /** Counted items in the period, to tell a product's order-mates apart. */
  periodItems: Item[];
  sort: Sort;
  onSort: (s: Sort) => void;
  query: string;
  onQuery: (q: string) => void;
  excludedCount: number;
  showExcluded: boolean;
  onShowExcluded: (on: boolean) => void;
  listRef: Ref<HTMLDivElement>;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => setOpen(open === id ? null : id);

  return (
    <section className="products" aria-label="Products">
      <div className="list-head">
        <h2>Products</h2>
        <div role="group" aria-label="Sort products" className="seg">
          {SORTS.map(([id, label]) => (
            <button key={id} aria-pressed={sort === id} className={sort === id ? 'on' : ''} onClick={() => onSort(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="search-row">
        <label className="search">
          <span className="visually-hidden">Search products</span>
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search products" />
        </label>
        {excludedCount > 0 && (
          <label className="excl-switch" title="Cancelled, refunded, unpaid or still on the way: in the report, not in the total">
            <span>
              Excluded <span className="muted">({excludedCount})</span>
            </span>
            <input type="checkbox" role="switch" aria-label={`Show ${excludedCount} excluded items`} checked={showExcluded} onChange={(e) => onShowExcluded(e.target.checked)} />
            <span className="track" aria-hidden="true">
              <span className="knob" />
            </span>
          </label>
        )}
      </div>

      <div className="list" tabIndex={0} aria-label="Product list" ref={listRef}>
        {rows.map((x) =>
          isCounted(x.status) ? (
            <CountedRow key={x.id} item={x} open={open === x.id} onToggle={() => toggle(x.id)} orderMates={periodItems.filter((y) => y.orderNo === x.orderNo).length - 1} />
          ) : (
            <ExcludedRow key={x.id} item={x} open={open === x.id} onToggle={() => toggle(x.id)} />
          )
        )}
        {!rows.length && <p className="none">No products match. Try another name or period.</p>}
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
