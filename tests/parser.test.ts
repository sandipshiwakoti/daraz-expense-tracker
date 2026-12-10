import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detectBlock, findNextPage, parseOrderDetail, parseOrderList } from '../lib/daraz/parser';
import { buildOrder } from '../lib/spend';

const load = (path: string) => new DOMParser().parseFromString(readFileSync(new URL(path, import.meta.url), 'utf8'), 'text/html');

describe('parser on synthetic pages', () => {
  it('reads an order detail page', () => {
    const p = parseOrderDetail(load('./fixtures/synthetic-detail.html'), '204118007919')!;
    expect(p.placedAt).toBe('2026-12-05');
    expect(p.subtotal).toBe(445000);
    expect(p.deliveryFee).toBe(15000);
    expect(p.voucher).toBe(35000);
    expect(p.paidTotal).toBe(425000);
    expect(p.items.map((i) => [i.name, i.unitPrice, i.qty, i.status])).toEqual([
      ['Running shoes', 325000, 1, 'delivered'],
      ['Steel water bottle', 37500, 2, 'delivered'],
      ['Phone case', 45000, 1, 'cancelled']
    ]);
    expect(p.items[0].variant).toBe('Color Family: Black, Size: 42');
    expect(p.items[0].imageUrl).toBe('https://static-01.daraz.com.np/p/shoes.jpg');
    expect(p.items[1].imageUrl).toBe('https://static-01.daraz.com.np/p/bottle.jpg');

    const { order, items } = buildOrder(p);
    expect(order.totalsMatched).toBe(true);
    expect(items[2].paid).toBe(0);
  });

  it('reads the order list and pager', () => {
    const doc = load('./fixtures/synthetic-list.html');
    expect(parseOrderList(doc)).toEqual(['204118015838', '204118007919', '204118000000', '204118099999']);
    expect(findNextPage(doc)?.getAttribute('aria-label')).toBe('Next page');
  });

  it('spots sign-in and checks', () => {
    const blank = new DOMParser().parseFromString('<body>hi</body>', 'text/html');
    expect(detectBlock(blank, 'https://member.daraz.com.np/user/login')).toBe('login');
    expect(detectBlock(blank, 'https://my.daraz.com.np/_____tmd_____/punish')).toBe('captcha');
    const slider = new DOMParser().parseFromString('<body><div id="nc_1_n1z"></div></body>', 'text/html');
    expect(detectBlock(slider, 'https://my.daraz.com.np/x')).toBe('captcha');
  });
});

// Real pages saved from Daraz (kept out of git): tests/fixtures/private/<orderNo>.html
// plus <orderNo>.json holding { "paidTotal": <paisa> } as shown on Daraz.
const privateDir = new URL('./fixtures/private/', import.meta.url);
let samples: string[] = [];
try {
  samples = readdirSync(privateDir).filter((f) => f.endsWith('.html'));
} catch {}
describe.skipIf(!samples.length)('parser on saved Daraz pages', () => {
  for (const f of samples) {
    it(f, () => {
      const orderNo = f.replace('.html', '');
      const p = parseOrderDetail(load(`./fixtures/private/${f}`), orderNo);
      expect(p).not.toBeNull();
      const { order, items } = buildOrder(p!);
      expect(order.totalsMatched).toBe(true);
      const expected = JSON.parse(readFileSync(new URL(`./fixtures/private/${orderNo}.json`, import.meta.url), 'utf8'));
      expect(order.paidTotal).toBe(expected.paidTotal);
      expect(items.length).toBeGreaterThan(0);
    });
  }
});

describe('order page without product links', () => {
  it('finds products from their photos', () => {
    const doc = new DOMParser().parseFromString(`<body>
      <div>Placed on 02 Nov 2026</div>
      <div class="pkg">
        <div class="row"><img src="//img.drz.lazcdn.com/p/a.jpg_80x80q80.jpg"><div><div>Wireless earbuds with charging case, black</div><div>Color Family: Black</div></div><div>Rs. 1,899</div><div>Qty: 1</div></div>
        <div class="row"><img src="//img.drz.lazcdn.com/p/b.jpg"><div><div>Steel water bottle 1 litre</div></div><div>Rs. 375</div><div>Qty: 2</div></div>
      </div>
      <img src="//img.drz.lazcdn.com/logo.png">
      <div><span>Subtotal</span><span>Rs. 2,649</span></div><div><span>Shipping Fee</span><span>Rs. 100</span></div><div><span>Total</span><span>Rs. 2,749</span></div>
    </body>`, 'text/html');
    const p = parseOrderDetail(doc, '1')!;
    expect(p.items.map((i) => [i.name, i.unitPrice, i.qty, i.imageUrl])).toEqual([
      ['Wireless earbuds with charging case, black', 189900, 1, 'https://img.drz.lazcdn.com/p/a.jpg_80x80q80.jpg'],
      ['Steel water bottle 1 litre', 37500, 2, 'https://img.drz.lazcdn.com/p/b.jpg']
    ]);
    expect(p.items[0].variant).toBe('Color Family: Black');
  });
});

describe('next page', () => {
  const doc = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');

  it('ignores Fusion "next-" classes on ordinary buttons', () => {
    const d = doc(`<div class="next-pagination"><button class="next-btn next-pagination-item next-prev" disabled>Prev</button>
      <button class="next-btn next-pagination-item next-current" aria-current="page">1</button>
      <button class="next-btn next-pagination-item">2</button>
      <button class="next-btn next-pagination-item next-next">Next</button></div>`);
    expect(findNextPage(d)?.textContent).toBe('Next');
  });

  it('stops when next is disabled on the last page', () => {
    const d = doc(`<div class="next-pagination"><button class="next-btn next-pagination-item">1</button>
      <button class="next-btn next-pagination-item next-current">2</button>
      <button class="next-btn next-pagination-item next-next" disabled>Next</button></div>`);
    expect(findNextPage(d)).toBeNull();
  });

  it('falls back to the page number after the current one', () => {
    const d = doc(`<ul class="pager"><li class="active">3</li><li><a>4</a></li></ul>`);
    expect(findNextPage(d)?.textContent).toBe('4');
  });

  it('finds a Load more button', () => {
    expect(findNextPage(doc(`<button class="x">Load More</button>`))?.textContent).toBe('Load More');
  });
});

describe('item status shared by a package', () => {
  const page = (body: string) =>
    new DOMParser().parseFromString(
      `<html><body><div>Order #555</div><div>Placed on 05 Dec 2026</div>${body}<div>Subtotal (2 items)</div><div>Rs. 2,000</div><div>Total</div><div>Rs. 2,000</div></body></html>`,
      'text/html'
    );
  const row = (n: number, extra = '') =>
    `<div class="item"><img src="https://static-01.daraz.com.np/p/item${n}.jpg" alt="Product number ${n} long name"><div class="title">Product number ${n} long name</div><div>Rs. 1,000</div><div>Qty: 1</div>${extra}</div>`;

  it('two products under one "Delivered" package line both count (no "No status found")', () => {
    const p = parseOrderDetail(page(`<div class="package"><div class="pkg-head">Package 1 <span>Delivered on 08 Dec 2026</span></div>${row(1)}${row(2)}</div>`), '555')!;
    expect(p.items.map((i) => i.status)).toEqual(['delivered', 'delivered']);
  });

  it("a cancelled neighbour's status doesn't leak into a product without one", () => {
    const p = parseOrderDetail(
      page(`<div class="package"><div class="pkg-head">Package 1 · Delivered</div>${row(1, '<div>Cancelled</div>')}${row(2)}</div>`),
      '555'
    )!;
    expect(p.items.map((i) => i.status)).toEqual(['cancelled', 'delivered']);
  });

  it('when only some products show a status and they all agree, the rest take it', () => {
    const p = parseOrderDetail(page(`<div>${row(1, '<div>Delivered</div>')}</div><div>${row(2)}</div>`), '555')!;
    expect(p.items.map((i) => i.status)).toEqual(['delivered', 'delivered']);
  });
});
