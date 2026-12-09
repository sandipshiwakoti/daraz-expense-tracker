import { useEffect, useState } from 'react';
import { plural, timeText } from '@/lib/format';
import { onVisit, pageVisits, type PageVisit } from '@/lib/daraz/guard';

/**
 * The reassurance line, with a quiet "What does it read?" link. Opens a plain
 * answer; the exact page addresses are one more tap away for anyone who
 * wants to check (from the guard's own log).
 */
export function ReadOnlyNote() {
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
