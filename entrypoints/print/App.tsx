import { useEffect, useMemo } from 'react';
import { Brand } from '@/components/icons';
import { useReport } from '@/components/useReport';
import { shortDate, whenText } from '@/lib/format';
import { rs } from '@/lib/money';
import { applyFilter, deliveryOf, monthGroups, orderCount, paidOf, periodLabel, priceOf, voucherOf, type Period } from '@/lib/report';

/** Print-ready report for "Export → PDF"; opens Chrome's print dialog to save as PDF. */
export function App() {
  const { loading, items, lastScanAt } = useReport(new URLSearchParams(location.search).get('rid') || null);
  const params = new URLSearchParams(location.search);
  const period = (params.get('period') || 'all') as Period;
  const custom = { from: params.get('from') || '', to: params.get('to') || '' };
  const query = params.get('q') || '';
  const rows = useMemo(() => applyFilter(items, { period, custom, query }), [items, period, custom.from, custom.to, query]);
  const label = periodLabel(period, custom);

  useEffect(() => {
    if (!loading) document.title = `Daraz spending - ${label.replace(/^You paid,?\s*/, '')}`;
  }, [loading, label]);

  if (loading) return null;

  return (
    <main className="sheet">
      <header className="head">
        <Brand tile={48} mark={32} fontSize={24} />
        <button className="btn btn-primary no-print" onClick={() => window.print()}>Save as PDF</button>
      </header>
      <h1 className="title">{label}{query ? `, matching "${query}"` : ''}</h1>
      <p className="muted">
        {rows.length} items in {orderCount(rows)} orders. Only completed purchases are counted.
        {lastScanAt ? ` Scanned ${whenText(lastScanAt)}.` : ''}
      </p>

      <section className="totals">
        <div><span>Total paid</span><strong className="num">{rs(paidOf(rows))}</strong></div>
        <div><span>At checkout</span><strong>{rs(priceOf(rows))}</strong></div>
        <div><span>Delivery</span><strong>+ {rs(deliveryOf(rows))}</strong></div>
        <div className="green"><span>Vouchers</span><strong>− {rs(voucherOf(rows))}</strong></div>
      </section>

      <table>
        <thead>
          <tr><th>Date</th><th>Product</th><th className="r">Qty</th><th className="r">Price</th><th className="r">Delivery</th><th className="r">Voucher</th><th className="r">Paid</th></tr>
        </thead>
        {monthGroups(rows).map((g) => (
          <tbody key={g.key}>
            <tr className="group"><td colSpan={6}>{g.label}</td><td className="r">{rs(g.total)}</td></tr>
            {g.items.map((x) => (
              <tr key={x.id}>
                <td className="nowrap">{shortDate(x.placedAt)}</td>
                <td>
                  <div className="prod">
                    {x.imageUrl && <img src={x.imageUrl} alt="" referrerPolicy="no-referrer" />}
                    <span>{x.name}{x.variant && <small>{x.variant}</small>}<small>Order {x.orderNo}</small></span>
                  </div>
                </td>
                <td className="r">{x.qty}</td>
                <td className="r nowrap">{rs(x.unitPrice * x.qty)}</td>
                <td className="r nowrap">{rs(x.deliveryShare)}</td>
                <td className="r nowrap">{x.voucherShare ? `− ${rs(x.voucherShare)}` : rs(0)}</td>
                <td className="r nowrap"><strong>{rs(x.paid)}</strong></td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </main>
  );
}
