import { plural } from '@/lib/format';
import { rs } from '@/lib/money';
import { isCounted, leftOutReason } from '@/lib/spend';
import { biggest, countText, deliveryOf, paidOf, priceOf, voucherOf } from '@/lib/report';
import type { Item } from '@/lib/types';
import type { Region } from '@/lib/regions';
import { Flag } from '@/components/Icon';
import { Diagnostic } from './Diagnostic';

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

export function Done({ region, items, all, update, note, diagnostic, onOpen, onRescan, onClose }: { region: Region; items: Item[]; all: Item[]; update: { read: number; upToDate: number } | null; note: string; diagnostic: string | null; onOpen: () => void; onRescan: () => void; onClose: () => void }) {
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
      <p className="lede place">
        You've spent on
        <Flag region={region} height={16} />
        Daraz {region.name}
      </p>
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
