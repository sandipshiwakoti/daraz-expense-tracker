import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detectBlock, parseOrderDetail, reconcilePrices } from '../lib/daraz/parser';
import { buildOrder, isCounted } from '../lib/spend';
import { toXlsx } from '../lib/xlsx';

describe('product title', () => {
  it('skips "Until 14 Dec 2026" style lines and prefers a title element', () => {
    const doc = new DOMParser().parseFromString(`<body>
      <div>Placed on 02 Nov 2026</div>
      <div class="row"><img src="//img.drz.lazcdn.com/p/a.jpg">
        <div><div class="item-title">USB-C fast charger 33W</div><div>Until 14 Dec 2026 for free returns, very long policy text here</div></div>
        <div>Rs. 990</div><div>Completed</div></div>
      <div><span>Subtotal</span><span>Rs. 990</span></div><div><span>Total</span><span>Rs. 990</span></div></body>`, 'text/html');
    const p = parseOrderDetail(doc, '1')!;
    expect(p.items[0].name).toBe('USB-C fast charger 33W');
    expect(p.items[0].status).toBe('completed');
  });
});

describe('prices not found', () => {
  it('gives missing prices what is left of the subtotal', () => {
    const items = [
      { name: 'A', variant: '', qty: 1, unitPrice: 30000, status: '', imageUrl: '' },
      { name: 'B', variant: '', qty: 1, unitPrice: 0, status: '', imageUrl: '' }
    ];
    reconcilePrices(items, 50000);
    expect(items.map((i) => i.unitPrice)).toEqual([30000, 20000]);
  });
});

describe('only completed items count', () => {
  it('counts delivered and completed only', () => {
    expect(isCounted('delivered')).toBe(true);
    expect(isCounted('completed')).toBe(true);
    expect(isCounted('cancelled')).toBe(false);
    expect(isCounted('refunded')).toBe(false);
    expect(isCounted('shipped')).toBe(false);
    expect(isCounted('')).toBe(false);
  });

  it('gives left-out items no share', () => {
    const { items } = buildOrder({
      orderNo: '1', placedAt: '2026-11-02', status: '', subtotal: 20000, deliveryFee: 1000, voucher: 0, paidTotal: 21000,
      items: [
        { name: 'A', variant: '', qty: 1, unitPrice: 10000, status: 'delivered', imageUrl: '' },
        { name: 'B', variant: '', qty: 1, unitPrice: 10000, status: 'cancelled', imageUrl: '' }
      ]
    });
    expect(items.map((x) => x.paid)).toEqual([11000, 0]);
  });
});

describe('xlsx', () => {
  it('writes a zip file', async () => {
    const blob = toXlsx([['Name', 'Paid'], ['Thing <b> & "x"', 12.5]], 'Daraz spend', [20, 10]);
    const buf = new Uint8Array(await blob.arrayBuffer());
    expect([buf[0], buf[1]]).toEqual([0x50, 0x4b]);
    writeFileSync(process.cwd() + '/node_modules/.det-test.xlsx', buf);
  });
});

import { byDarazOrder } from '../lib/report';
import { orderIdsIn } from '../lib/daraz/net';
import { statusOf } from '../lib/daraz/parser';
import type { Item } from '../lib/types';

describe('round 4', () => {
  const it2 = (id: string, orderNo: string, placedAt: string) => ({ id, orderNo, placedAt } as Item);

  it('sorts like Daraz: newest order first, items in page order', () => {
    const xs = [it2('217129571546562-1', '217129571546562', '2026-11-13'), it2('217257766946562-1', '217257766946562', '2026-11-28'),
      it2('217257766946562-0', '217257766946562', '2026-11-28'), it2('217129571546562-0', '217129571546562', '2026-11-13'),
      it2('217129571346562-0', '217129571346562', '2026-11-13')];
    expect(xs.sort(byDarazOrder).map((x) => x.id)).toEqual(['217257766946562-0', '217257766946562-1', '217129571546562-0', '217129571546562-1', '217129571346562-0']);
  });

  it('refunded or cancelled badge wins over delivered; buttons are ignored', () => {
    const d = (h: string) => new DOMParser().parseFromString(`<body><div id="r">${h}</div></body>`, 'text/html').getElementById('r')!;
    expect(statusOf(d('<span>Delivered</span><span>Refunded</span>'))).toBe('refunded');
    expect(statusOf(d('<span>Delivered</span><button>Return</button><a>Request refund</a>'))).toBe('delivered');
    expect(statusOf(d('<span>Cancelled</span>'))).toBe('cancelled');
  });

  it('ignores recommendation blocks and caps at the subtotal item count', () => {
    const doc = new DOMParser().parseFromString(`<body><div>Placed on 28 Nov 2026</div>
      <div class="row"><img src="//img.drz.lazcdn.com/p/a.jpg"><div class="title">Top load washing machine cover</div><div>Rs. 1,088</div><span>Delivered</span></div>
      <div><span>Subtotal (1 Items)</span><span>Rs. 1,088</span></div><div><span>Total</span><span>Rs. 1,088</span></div>
      <section><h3>Just For You</h3><div class="row"><img src="//img.drz.lazcdn.com/p/b.jpg"><div class="title">Shoe washing machine bag</div><div>Rs. 299</div></div></section>
    </body>`, 'text/html');
    const p = parseOrderDetail(doc, '217257766946562')!;
    expect(p.items.map((i) => i.name)).toEqual(['Top load washing machine cover']);
  });

  it('list responses: ids come from order numbers', () => {
    expect(orderIdsIn({ data: [{ tradeOrderId: '1111111111' }, { tradeOrderId: '2222222222' }] })).toEqual(['1111111111', '2222222222']);
  });
});

describe('refund messages', () => {
  const page = (body: string) => new DOMParser().parseFromString(`<body><div>Placed on 13 Nov 2026</div><main>${body}</main>
    <div><span>Subtotal (2 Items)</span><span>Rs. 881</span></div><div><span>Total</span><span>Rs. 881</span></div>
    <footer>Items returned within 7 days are refunded to your wallet.</footer></body>`, 'text/html');

  it('"Your refund has been approved" under a delivered item leaves it out', () => {
    const p = parseOrderDetail(page(`
      <div class="pkg">
        <div class="row"><img src="//img.drz.lazcdn.com/p/a.jpg"><div class="title">Shoe washing machine bag</div><div>Rs. 299</div><span>Delivered</span></div>
        <div class="refund-card"><p>Your refund has been approved</p></div>
        <div class="row"><img src="//img.drz.lazcdn.com/p/b.jpg"><div class="title">5 in 1 mesh laundry bag</div><div>Rs. 582</div><span>Delivered</span></div>
      </div>`), '1')!;
    expect(p.items.map((i) => [i.name, i.status])).toEqual([['Shoe washing machine bag', 'refunded'], ['5 in 1 mesh laundry bag', 'delivered']]);
  });

  it('policy text and the footer do not mark items', () => {
    const p = parseOrderDetail(page(`
      <div class="pkg">
        <div class="row"><img src="//img.drz.lazcdn.com/p/a.jpg"><div class="title">Shoe washing machine bag</div><div>Rs. 299</div><span>Delivered</span><span>7 days free return</span></div>
        <div class="row"><img src="//img.drz.lazcdn.com/p/b.jpg"><div class="title">5 in 1 mesh laundry bag</div><div>Rs. 582</div><span>Delivered</span><button>Request refund</button></div>
      </div>`), '1')!;
    expect(p.items.map((i) => i.status)).toEqual(['delivered', 'delivered']);
  });
});

describe('sign-in check', () => {
  it('a hidden login popup is not "signed out"', () => {
    const d = new DOMParser().parseFromString('<body><h1>My Orders</h1><div style="display:none"><input type="password"><button>Log in</button></div></body>', 'text/html');
    expect(detectBlock(d, 'https://my.daraz.com.np/customer/order/index')).toBeNull();
  });
});
