import { useMemo } from 'react';
import { MonthBars, type Month } from '@/components/MonthBars';
import { isoDate, plural } from '@/lib/format';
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
          <button className="range-clear" onClick={() => onCustom({ from: '', to: '' })} disabled={!custom.from && !custom.to} aria-label="Clear both dates">
            Clear
          </button>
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
  onShowExcluded,
  onPickMonth
}: {
  period: Period;
  custom: Range;
  /** Counted items in the period. */
  shown: Item[];
  /** Every counted item, for the 12-month bars. */
  all: Item[];
  excludedCount: number;
  onShowExcluded: () => void;
  /** A bar was clicked: show just that month. */
  onPickMonth: (m: Month) => void;
}) {
  return (
    <section className="summary" aria-label="Summary">
      <div className="muted small">{periodLabel(period, custom)}</div>
      <div className="num big">{rs(paidOf(shown))}</div>
      <div className="muted xs sum-count">
        {plural(shown.length, 'item')} · {plural(orderCount(shown), 'order')}
        {excludedCount > 0 && (
          <>
            {' · '}
            <button className="text-link" onClick={onShowExcluded} title="Cancelled, refunded, unpaid or still on the way">
              {excludedCount} not counted
            </button>
          </>
        )}
      </div>
      <div className="split">
        <Figure label="At checkout" value={rs(priceOf(shown))} />
        <Figure label="Delivery" value={`+ ${rs(deliveryOf(shown))}`} />
        <Figure label="Vouchers" value={`− ${rs(voucherOf(shown))}`} tone="green" />
      </div>
      <MonthChart all={all} shown={shown} period={period} custom={custom} onPick={onPickMonth} />
    </section>
  );
}

/** The last 12 months as bars; click one to see just that month. */
function MonthChart({ all, shown, period, custom, onPick }: { all: Item[]; shown: Item[]; period: Period; custom: Range; onPick: (m: Month) => void }) {
  const months = useMemo(() => last12Months(all), [all]);
  const shownMonths = new Set(shown.map((x) => x.placedAt.slice(0, 7)));
  return (
    <div className="chart">
      <div className="chart-head">
        <span className="muted xs">Last 12 months</span>
        <span className="muted xs">Click a bar to see that month</span>
      </div>
      <MonthBars
        months={months}
        tone={(m) => (shownMonths.has(m.start.slice(0, 7)) ? 'lit' : '')}
        picked={(m) => period === 'custom' && custom.from === m.start && custom.to === m.end}
        onPick={onPick}
      />
    </div>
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
