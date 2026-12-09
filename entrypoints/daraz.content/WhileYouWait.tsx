import { useEffect, useMemo, useState } from 'react';
import { TIMING } from '@/lib/config';
import { tipsFor } from '@/lib/insights';
import type { Item } from '@/lib/types';

/**
 * A rotating card of shopping tips and facts, so a long scan has something
 * worth reading. Pauses while hovered or focused.
 */
export function WhileYouWait({ items }: { items: Item[] }) {
  const [seed] = useState(() => Math.floor(Math.random() * 1000) + 1);
  // Recompute only when the order count changes enough to matter.
  const orderCount = useMemo(() => new Set(items.map((x) => x.orderNo)).size, [items]);
  const enough = Math.min(orderCount, 6);
  const insights = useMemo(() => tipsFor(items, seed), [enough, seed]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || insights.length < 2) return;
    const t = setInterval(() => setI((n) => n + 1), TIMING.tipRotateMs);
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
