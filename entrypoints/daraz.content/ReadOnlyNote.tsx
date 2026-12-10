import { useEffect, useState } from 'react';
import { plural, timeText } from '@/lib/format';
import { onVisit, pageVisits, type PageVisit } from '@/lib/daraz/guard';

const ICONS = {
  read: <path d="M2 8s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z M8 6.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z" />,
  never: <path d="M8 2.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM4.2 4.2l7.6 7.6" />,
  local: <path d="M4 7V5.5a4 4 0 018 0V7M3.5 7h9v6.5h-9z" />
};

/**
 * One quiet line under the receipt: read-only, and results stay here.
 * "Details" opens what the scan reads, what it never does, and every page
 * address it visited (from the guard's own log), for anyone who wants to check.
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
  const rows: [keyof typeof ICONS, string, string][] = [
    ['read', 'Reads only your orders', `Your order list and each order's page on ${location.hostname}`],
    ['never', 'Never changes anything', 'No buying, cancelling, reviews or forms'],
    ['local', 'Stays in this browser', 'Nothing is sent anywhere']
  ];
  return (
    <section className={open ? 'privacy open' : 'privacy'} aria-label="What the scan reads">
      <button className="pv-line" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">{ICONS.local}</svg>
        <span>
          <b>Read-only</b> · results stay in this browser
        </span>
        <span className="pv-toggle">{open ? 'Hide' : 'Details'}</span>
      </button>
      {open && (
        <div className="pv-more">
          <ul>
            {rows.map(([icon, title, text]) => (
              <li key={icon} className={icon}>
                <span className="pv-icon" aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14">{ICONS[icon]}</svg>
                </span>
                <span>
                  <strong>{title}</strong>
                  <span className="pv-text">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          {visits.length > 0 && (
            <>
              <button className="pv-pages" aria-expanded={showPages} onClick={() => setShowPages(!showPages)}>
                <span>
                  {plural(visits.length, 'page')} opened{orders ? ` · ${plural(orders, 'order')}` : ''}
                </span>
                <span aria-hidden="true">{showPages ? 'Hide' : 'Show'}</span>
              </button>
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
            </>
          )}
        </div>
      )}
    </section>
  );
}
