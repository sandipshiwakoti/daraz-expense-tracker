import { useMemo } from 'react';
import type { Tick } from '@/lib/daraz/scanner';
import { MONTHS } from '@/lib/format';

const MAX_COLUMNS = 120;

interface Column { paid: number | null; month: number | null; current: boolean; label: string | null }

/** One bar per order (bucketed past 120), oldest on the left; reading runs right to left. */
export function Timeline({ ticks, index, prep }: { ticks: Tick[]; index: number; prep: boolean }) {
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
          <div key={i} style={{ height: c.paid != null ? 14 + Math.round((c.paid / maxPaid) * 46) : 6, background: c.paid != null ? 'var(--orange)' : c.current ? 'var(--orange-soft)' : 'var(--bar-off)' }} />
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
