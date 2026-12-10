import { useState } from 'react';
import { MONTHS, plural } from '@/lib/format';
import { rs } from '@/lib/money';
import type { last12Months } from '@/lib/report';

export type Month = ReturnType<typeof last12Months>[number];

/**
 * Twelve months as bars, each a button with a tooltip (month, amount, orders,
 * items; "Highest" on the top month). Shared by the popup and the side panel.
 * `tone` colours a bar: 'lit' (brand), 'soft' (light brand) or '' (grey).
 */
export function MonthBars({
  months,
  tone,
  picked,
  onPick
}: {
  months: Month[];
  tone: (m: Month) => 'lit' | 'soft' | '';
  picked?: (m: Month) => boolean;
  /** Clicking a bar; without it the bars only show their tooltip. */
  onPick?: (m: Month) => void;
}) {
  const max = Math.max(1, ...months.map((m) => m.total));
  const [hover, setHover] = useState<number | null>(null);
  const tip = hover == null ? null : months[hover];
  const last = months.length - 1;
  // Keep the tooltip inside the card at both ends.
  const tipPos = hover == null ? {} : hover < 2 ? { left: 0 } : hover > last - 2 ? { right: 0 } : { left: `${((hover + 0.5) / months.length) * 100}%`, transform: 'translateX(-50%)' };

  return (
    <div className="mchart" onMouseLeave={() => setHover(null)}>
      {tip && (
        <div className="tip" style={tipPos} role="status">
          <div className="tip-head">
            <strong>{MONTHS[tip.m]} {tip.y}</strong>
            {tip.total === max && tip.total > 0 && <span className="tip-tag">Highest</span>}
          </div>
          {tip.total > 0 ? (
            <>
              <div className="num tip-total">{rs(tip.total)}</div>
              <div className="muted xs">
                {plural(tip.orders, 'order')} · {plural(tip.items, 'item')}
              </div>
            </>
          ) : (
            <div className="muted xs">No completed purchases</div>
          )}
        </div>
      )}
      <div className="month-bars" role="group" aria-label="Spending in the last 12 months">
        {months.map((m, i) => {
          const on = picked?.(m) ?? false;
          const cls = ['bar', tone(m), on ? 'picked' : '', hover === i ? 'hot' : ''].filter(Boolean).join(' ');
          return (
            <button
              key={m.start}
              className="mb"
              aria-label={`${MONTHS[m.m]} ${m.y}: ${rs(m.total)}, ${plural(m.orders, 'order')}${onPick ? '. Show this month.' : ''}`}
              aria-pressed={onPick ? on : undefined}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={onPick ? () => onPick(m) : undefined}
              style={onPick ? undefined : { cursor: 'default' }}
            >
              <span className={cls} style={{ height: `${Math.max(4, Math.round((m.total / max) * 100))}%` }} />
              <span className="mb-label">{m.name[0]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
