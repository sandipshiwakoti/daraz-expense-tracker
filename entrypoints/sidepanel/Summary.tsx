import { isoDate, MONTHS, plural } from '@/lib/format';
import { rs } from '@/lib/money';
import { deliveryOf, last12Months, orderCount, paidOf, PERIODS, periodLabel, priceOf, voucherOf, type Period, type Range } from '@/lib/report';
import type { Item } from '@/lib/types';

/** Period buttons, and custom From/To dates when "Custom" is picked. */
export function PeriodPicker({
  period,
  custom,
  onPeriod,
  onCustom
}: {
  period: Period;
  custom: Range;
  onPeriod: (p: Period) => void;
  onCustom: (r: Range) => void;
}) {
  const today = isoDate(new Date());
  return (
    <>
      <div role="group" aria-label="Period" className="periods">
        {PERIODS.map(({ id, label }) => (
          <button key={id} aria-pressed={period === id} className={period === id ? 'on' : ''} onClick={() => onPeriod(id)}>
            {label}
          </button>
        ))}
      </div>
      {period === 'custom' && (
        <div className="range">
          <label>
            <span>From</span>
            <input type="date" value={custom.from} max={custom.to || today} onChange={(e) => onCustom({ ...custom, from: e.target.value })} />
          </label>
          <label>
            <span>To</span>
            <input type="date" value={custom.to} min={custom.from || undefined} max={today} onChange={(e) => onCustom({ ...custom, to: e.target.value })} />
          </label>
        </div>
      )}
    </>
  );
}

/** Total paid for the period, its breakdown, and the last 12 months as bars. */
export function Summary({
  period,
  custom,
  shown,
  all,
  excludedCount,
  onShowExcluded
}: {
  period: Period;
  custom: Range;
  /** Counted items in the period. */
  shown: Item[];
  /** Every counted item, for the 12-month bars. */
  all: Item[];
  excludedCount: number;
  onShowExcluded: () => void;
}) {
  const months = last12Months(all);
  const max = Math.max(1, ...months.map((m) => m.total));
  const shownMonths = new Set(shown.map((x) => x.placedAt.slice(0, 7)));

  return (
    <section className="summary" aria-label="Summary">
      <div className="between">
        <span className="muted small">{periodLabel(period, custom)}</span>
        <span className="muted small">
          {plural(shown.length, 'item')} in {plural(orderCount(shown), 'order')}
        </span>
      </div>
      <div className="num big">{rs(paidOf(shown))}</div>
      <div className="split">
        <Figure label="At checkout" value={rs(priceOf(shown))} />
        <Figure label="Delivery" value={`+ ${rs(deliveryOf(shown))}`} />
        <Figure label="Vouchers" value={`− ${rs(voucherOf(shown))}`} tone="green" />
      </div>
      <p className="total-note">
        Only completed purchases count.
        {excludedCount > 0 && (
          <>
            {' '}
            <button className="text-link" onClick={onShowExcluded}>
              {plural(excludedCount, 'item')} not in this total
            </button>
          </>
        )}
      </p>
      <div className="month-bars" role="img" aria-label={'Last 12 months: ' + months.map((m) => `${m.name} ${rs(m.total)}`).join(', ')}>
        {months.map((m) => (
          <div key={m.start} title={`${MONTHS[m.m]} ${m.y}: ${rs(m.total)}`}>
            <div className={shownMonths.has(m.start.slice(0, 7)) ? 'bar lit' : 'bar'} style={{ height: Math.max(3, Math.round((m.total / max) * 50)) }} />
            <span>{m.name[0]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'green' }) {
  return (
    <div className={tone}>
      <div className="label">{label}</div>
      <div className="val">{value}</div>
    </div>
  );
}
